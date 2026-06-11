from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.admin.schemas import (
    AdminOverview,
    AuditLogPage,
    AuditLogRead,
    SessionRead,
    TenantActivity,
)
from app.audit.hooks import token_revoked
from app.audit.models import AuditLog
from app.auth.dependencies import require_internal_admin
from app.core.csrf import verify_csrf
from app.datasources.models import TenantDatasource
from app.db.context import set_app_context
from app.db.session import get_db
from app.sessions.models import RefreshToken
from app.sessions.service import SessionService
from app.tenants.models import Tenant
from app.users.models import User

router = APIRouter(tags=["admin"])


def _admin_context(db: Session, actor: User) -> None:
    """Establish internal-admin context so the cross-tenant SELECT policies apply.

    In production `require_internal_admin` already sets this via get_current_user;
    setting it here keeps the route correct when that dependency is overridden in tests.
    """
    set_app_context(db, user_id=actor.id, is_internal_admin=True)


def _audit_row(row) -> AuditLogRead:
    log: AuditLog = row.AuditLog
    return AuditLogRead(
        id=log.id,
        created_at=log.created_at,
        event_type=log.event_type,
        tenant_id=log.tenant_id,
        tenant_name=row.tenant_name,
        actor_user_id=log.actor_user_id,
        actor_email=row.actor_email,
        target_type=log.target_type,
        target_id=log.target_id,
        metadata=log.metadata_json or {},
    )


def _audit_query():
    return (
        select(AuditLog, User.email.label("actor_email"), Tenant.name.label("tenant_name"))
        .outerjoin(User, User.id == AuditLog.actor_user_id)
        .outerjoin(Tenant, Tenant.id == AuditLog.tenant_id)
    )


@router.get("/overview", response_model=AdminOverview)
def get_overview(
    db: Session = Depends(get_db),
    actor: User = Depends(require_internal_admin),
) -> AdminOverview:
    _admin_context(db, actor)

    tenant_rows = db.execute(select(Tenant.status, Tenant.mfa_required_for_admin)).all()
    tenants_total = len(tenant_rows)
    tenants_active = sum(1 for r in tenant_rows if r.status == "active")
    tenants_suspended = sum(1 for r in tenant_rows if r.status != "active")
    tenants_mfa_required = sum(1 for r in tenant_rows if r.mfa_required_for_admin)

    users_active = db.scalar(
        select(func.count()).select_from(User).where(User.is_active.is_(True))
    ) or 0

    datasources_active = db.scalar(
        select(func.count()).select_from(TenantDatasource).where(TenantDatasource.is_active.is_(True))
    ) or 0
    tenants_with_active_datasource = db.scalar(
        select(func.count(func.distinct(TenantDatasource.tenant_id))).where(
            TenantDatasource.is_active.is_(True)
        )
    ) or 0

    since = datetime.now(timezone.utc) - timedelta(hours=24)
    activity_rows = db.execute(
        select(AuditLog.event_type, func.count().label("count"))
        .where(AuditLog.created_at >= since)
        .group_by(AuditLog.event_type)
        .order_by(func.count().desc())
    ).all()
    activity_24h = [TenantActivity(event_type=r.event_type, count=r.count) for r in activity_rows]

    recent_rows = db.execute(
        _audit_query().order_by(AuditLog.created_at.desc()).limit(10)
    ).all()
    recent_events = [_audit_row(r) for r in recent_rows]

    return AdminOverview(
        tenants_total=tenants_total,
        tenants_active=tenants_active,
        tenants_suspended=tenants_suspended,
        tenants_mfa_required=tenants_mfa_required,
        users_active=users_active,
        datasources_active=datasources_active,
        tenants_with_active_datasource=tenants_with_active_datasource,
        activity_24h=activity_24h,
        recent_events=recent_events,
    )


@router.get("/audit-logs", response_model=AuditLogPage)
def list_audit_logs(
    db: Session = Depends(get_db),
    actor: User = Depends(require_internal_admin),
    event_type: list[str] | None = Query(None),
    tenant_id: UUID | None = Query(None),
    actor_user_id: UUID | None = Query(None),
    date_from: datetime | None = Query(None),
    date_to: datetime | None = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
) -> AuditLogPage:
    _admin_context(db, actor)

    filters = []
    if event_type:
        filters.append(AuditLog.event_type.in_(event_type))
    if tenant_id is not None:
        filters.append(AuditLog.tenant_id == tenant_id)
    if actor_user_id is not None:
        filters.append(AuditLog.actor_user_id == actor_user_id)
    if date_from is not None:
        filters.append(AuditLog.created_at >= date_from)
    if date_to is not None:
        filters.append(AuditLog.created_at <= date_to)

    total = db.scalar(
        select(func.count()).select_from(AuditLog).where(*filters)
    ) or 0
    rows = db.execute(
        _audit_query().where(*filters).order_by(AuditLog.created_at.desc()).limit(limit).offset(offset)
    ).all()
    return AuditLogPage(items=[_audit_row(r) for r in rows], total=total)


@router.get("/sessions", response_model=list[SessionRead])
def list_sessions(
    db: Session = Depends(get_db),
    actor: User = Depends(require_internal_admin),
) -> list[SessionRead]:
    _admin_context(db, actor)
    now = datetime.now(timezone.utc)
    rows = db.execute(
        select(
            RefreshToken.family_id,
            RefreshToken.user_id,
            RefreshToken.tenant_id,
            RefreshToken.created_at,
            RefreshToken.expires_at,
            User.email.label("user_email"),
            Tenant.name.label("tenant_name"),
        )
        .outerjoin(User, User.id == RefreshToken.user_id)
        .outerjoin(Tenant, Tenant.id == RefreshToken.tenant_id)
        .where(RefreshToken.revoked_at.is_(None), RefreshToken.expires_at > now)
        .order_by(RefreshToken.created_at.desc())
    ).all()
    return [
        SessionRead(
            family_id=r.family_id,
            user_id=r.user_id,
            user_email=r.user_email,
            tenant_id=r.tenant_id,
            tenant_name=r.tenant_name,
            created_at=r.created_at,
            expires_at=r.expires_at,
        )
        for r in rows
    ]


@router.post("/sessions/{family_id}/revoke", dependencies=[Depends(verify_csrf)])
def revoke_session(
    family_id: UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(require_internal_admin),
) -> dict:
    _admin_context(db, actor)
    revoked = SessionService(db).revoke_family(family_id)
    if revoked:
        token_revoked(db, tenant_id=None, actor_user_id=actor.id)
    db.commit()
    return {"revoked": revoked}
