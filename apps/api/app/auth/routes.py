from __future__ import annotations

import secrets

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.audit import hooks as audit_hooks
from app.auth.dependencies import get_current_user
from app.auth.schemas import CurrentUserResponse, LoginRequest, LoginResponse, MfaVerifyRequest
from app.core.config import get_settings
from app.core.csrf import verify_csrf
from app.core.errors import AppError
from app.core.rate_limit import rate_limit
from app.db.context import set_app_context
from app.db.session import get_db
from app.mfa.service import MfaService
from app.rbac.service import RbacService
from app.security.passwords import verify_password
from app.sessions.service import SessionService
from app.tenants.models import Tenant
from app.users.models import User
from app.users.schemas import PasswordChange
from app.users.service import UserService

router = APIRouter(tags=["auth"])


def _set_session_cookies(response: Response, access_token: str, refresh_token: str) -> None:
    settings = get_settings()
    csrf = secrets.token_urlsafe(32)
    cookie_args = {
        "httponly": True,
        "secure": settings.cookie_secure,
        "samesite": settings.cookie_samesite,
    }
    response.set_cookie(settings.access_cookie_name, access_token, max_age=settings.access_token_ttl_seconds, **cookie_args)
    response.set_cookie(settings.refresh_cookie_name, refresh_token, max_age=settings.refresh_token_ttl_seconds, **cookie_args)
    response.set_cookie(
        settings.csrf_cookie_name,
        csrf,
        max_age=settings.refresh_token_ttl_seconds,
        httponly=False,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
    )


def _requires_mfa(db: Session, user: User) -> bool:
    if get_settings().skip_mfa_for_dev:
        return False
    if user.is_internal_admin:
        return user.mfa_enabled
    if user.is_tenant_admin and user.tenant_id:
        tenant = db.get(Tenant, user.tenant_id)
        return bool(tenant and tenant.mfa_required_for_admin)
    return False


@router.post("/login", response_model=LoginResponse)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> LoginResponse:
    rate_limit(request, bucket="auth_login", limit=get_settings().rate_limit_auth_per_minute)
    db.execute(text("SELECT set_config('app.auth_lookup', 'true', true)"))
    user = db.scalar(select(User).where(func.lower(User.email) == payload.email.lower()))
    if user is None or not verify_password(payload.password, user.password_hash):
        audit_hooks.login_failed(db, email=payload.email)
        db.commit()
        raise AppError("Invalid credentials", status_code=401, code="invalid_credentials")
    set_app_context(db, user_id=user.id, tenant_id=user.tenant_id, is_internal_admin=user.is_internal_admin)
    if _requires_mfa(db, user):
        challenge, _ = MfaService(db).create_email_challenge(user)
        audit_hooks.otp_sent(db, tenant_id=user.tenant_id, actor_user_id=user.id)
        db.commit()
        return LoginResponse(mfa_required=True, challenge_id=challenge.id)
    session_service = SessionService(db)
    refresh_raw, _ = session_service.create_refresh_token(user)
    access = session_service.create_access_token(user)
    audit_hooks.login_success(db, tenant_id=user.tenant_id, actor_user_id=user.id)
    db.commit()
    _set_session_cookies(response, access, refresh_raw)
    return LoginResponse(mfa_required=False)


@router.post("/mfa/verify")
def verify_mfa(
    payload: MfaVerifyRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict[str, bool]:
    rate_limit(request, bucket="auth_mfa", limit=get_settings().rate_limit_otp_per_minute)
    db.execute(text("SELECT set_config('app.auth_lookup', 'true', true)"))
    try:
        user = MfaService(db).verify(payload.challenge_id, payload.code)
    except AppError as exc:
        if exc.code == "mfa_expired":
            audit_hooks.otp_expired(db)
        elif exc.code in {"mfa_code_invalid", "mfa_consumed", "mfa_attempts_exceeded"}:
            audit_hooks.otp_failed(db, reason=exc.code)
        db.commit()
        raise
    session_service = SessionService(db)
    refresh_raw, _ = session_service.create_refresh_token(user)
    access = session_service.create_access_token(user)
    audit_hooks.otp_verified(db, tenant_id=user.tenant_id, actor_user_id=user.id)
    audit_hooks.login_success(db, tenant_id=user.tenant_id, actor_user_id=user.id)
    db.commit()
    _set_session_cookies(response, access, refresh_raw)
    return {"ok": True}


@router.post("/refresh", dependencies=[Depends(verify_csrf)])
def refresh(request: Request, response: Response, db: Session = Depends(get_db)) -> dict[str, bool]:
    # CSRF token is rotated here: _set_session_cookies generates a new token on every call.
    settings = get_settings()
    rate_limit(request, bucket="auth_refresh", limit=settings.rate_limit_refresh_per_minute)
    raw = request.cookies.get(settings.refresh_cookie_name)
    if not raw:
        raise AppError("Refresh token required", status_code=401, code="refresh_required")
    db.execute(text("SELECT set_config('app.auth_lookup', 'true', true)"))
    try:
        user, new_refresh = SessionService(db).rotate_refresh_token(raw)
    except AppError as exc:
        if exc.code == "refresh_reuse_detected":
            audit_hooks.reuse_detected(db, tenant_id=None, actor_user_id=None)
            db.commit()
        raise
    access = SessionService(db).create_access_token(user)
    audit_hooks.token_refreshed(db, tenant_id=user.tenant_id, actor_user_id=user.id)
    db.commit()
    _set_session_cookies(response, access, new_refresh)
    return {"ok": True}


@router.post("/logout", status_code=204, dependencies=[Depends(verify_csrf)])
def logout(request: Request, response: Response, db: Session = Depends(get_db)) -> Response:
    settings = get_settings()
    raw = request.cookies.get(settings.refresh_cookie_name)
    revoked = SessionService(db).revoke(raw)
    if revoked is not None:
        audit_hooks.token_revoked(db, tenant_id=revoked.tenant_id, actor_user_id=revoked.user_id)
        audit_hooks.logout(db, tenant_id=revoked.tenant_id, actor_user_id=revoked.user_id)
    else:
        audit_hooks.logout(db)
    db.commit()
    response.delete_cookie(settings.access_cookie_name)
    response.delete_cookie(settings.refresh_cookie_name)
    response.delete_cookie(settings.csrf_cookie_name)
    response.status_code = 204
    return response


@router.post("/change-password", status_code=204, dependencies=[Depends(verify_csrf)])
def change_password(
    payload: PasswordChange,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
) -> None:
    UserService(db).change_password(actor, payload.current_password, payload.new_password)
    db.commit()


@router.get("/me", response_model=CurrentUserResponse)
def me(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> CurrentUserResponse:
    return CurrentUserResponse(
        id=user.id,
        tenant_id=user.tenant_id,
        email=user.email,
        full_name=user.full_name,
        is_internal_admin=user.is_internal_admin,
        is_tenant_admin=user.is_tenant_admin,
        permissions=sorted(RbacService(db).resolve_all_permissions(user)),
    )
