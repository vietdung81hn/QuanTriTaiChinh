from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.core.errors import AppError
from app.db.context import set_app_context
from app.db.session import get_db
from app.rbac.models import Role
from app.rbac.schemas import RoleRead
from app.users.models import User

router = APIRouter(tags=["rbac"])


@router.get("", response_model=list[RoleRead])
def list_roles(
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tenant_id: UUID | None = Query(None),
) -> list[Role]:
    effective_tid = actor.tenant_id or (tenant_id if actor.is_internal_admin else None)
    if effective_tid is None:
        raise AppError("Tenant context required", status_code=400, code="tenant_context_required")
    if actor.is_internal_admin:
        set_app_context(db, user_id=actor.id, tenant_id=effective_tid, is_internal_admin=True)
    return list(db.scalars(select(Role).order_by(Role.name)).all())
