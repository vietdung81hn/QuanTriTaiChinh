from uuid import UUID

from fastapi import Cookie, Depends
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.db.context import set_app_context
from app.db.session import get_db
from app.sessions.service import SessionService
from app.users.models import User


def get_current_user(
    db: Session = Depends(get_db),
    access_cookie: str | None = Cookie(default=None, alias=get_settings().access_cookie_name),
) -> User:
    if not access_cookie:
        raise AppError("Authentication required", status_code=401, code="auth_required")
    user_id: UUID = SessionService(db).verify_access_token(access_cookie)
    # Auth lookup happens before tenant context exists; without this flag the users
    # RLS SELECT policy hides every non-internal-admin row → tenant users get 401.
    db.execute(text("SELECT set_config('app.auth_lookup', 'true', true)"))
    user = db.scalar(select(User).where(User.id == user_id))
    db.execute(text("SELECT set_config('app.auth_lookup', 'false', true)"))
    if user is None or not user.is_active:
        raise AppError("Authentication required", status_code=401, code="auth_required")
    set_app_context(
        db,
        user_id=user.id,
        tenant_id=user.tenant_id,
        is_internal_admin=user.is_internal_admin,
    )
    return user


def require_internal_admin(user: User = Depends(get_current_user)) -> User:
    if not user.is_internal_admin:
        raise AppError("Internal admin required", status_code=403, code="internal_admin_required")
    return user

