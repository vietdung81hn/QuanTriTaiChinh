from __future__ import annotations

from uuid import UUID

from sqlalchemy import text
from sqlalchemy.orm import Session


def set_app_context(
    db: Session,
    *,
    user_id: UUID | None = None,
    tenant_id: UUID | None = None,
    is_internal_admin: bool = False,
) -> None:
    if user_id:
        db.execute(text("SELECT set_config('app.user_id', :value, true)"), {"value": str(user_id)})
    if tenant_id:
        db.execute(text("SELECT set_config('app.tenant_id', :value, true)"), {"value": str(tenant_id)})
    db.execute(
        text("SELECT set_config('app.is_internal_admin', :value, true)"),
        {"value": "true" if is_internal_admin else "false"},
    )


def require_tenant_context(tenant_id: UUID | None) -> UUID:
    if tenant_id is None:
        raise ValueError("Tenant-scoped operation requires explicit tenant context")
    return tenant_id

