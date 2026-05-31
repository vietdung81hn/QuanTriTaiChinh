from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.core.csrf import verify_csrf
from app.core.errors import AppError
from app.db.context import set_app_context
from app.db.session import get_db
from app.rbac.models import Role, UserRole
from app.users.models import User
from app.users.schemas import PasswordReset, UserCreate, UserRead, UserRoleChange, UserUpdate
from app.users.service import UserService

router = APIRouter(tags=["users"])


def _effective_tid(actor: User, tenant_id: UUID | None) -> UUID:
    if actor.tenant_id is not None:
        return actor.tenant_id
    if actor.is_internal_admin and tenant_id is not None:
        return tenant_id
    raise AppError("Tenant context required", status_code=400, code="tenant_context_required")


@router.get("", response_model=list[UserRead])
def list_users(
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tenant_id: UUID | None = Query(None),
):
    tid = _effective_tid(actor, tenant_id)
    if actor.is_internal_admin:
        set_app_context(db, user_id=actor.id, tenant_id=tid, is_internal_admin=True)

    service = UserService(db)
    service.require_user_manager(actor)
    users = service.list_for_tenant(tid)

    role_rows = db.execute(
        select(UserRole.user_id, Role.id.label("role_id"), Role.key, Role.name)
        .join(Role, Role.id == UserRole.role_id)
        .where(UserRole.tenant_id == tid)
    ).all()
    roles_by_user: dict[str, list] = {}
    for row in role_rows:
        roles_by_user.setdefault(str(row.user_id), []).append(
            {"id": str(row.role_id), "key": row.key, "name": row.name}
        )

    return [
        {**UserRead.model_validate(u).model_dump(), "roles": roles_by_user.get(str(u.id), [])}
        for u in users
    ]


@router.post("", response_model=UserRead, status_code=201, dependencies=[Depends(verify_csrf)])
def create_user(
    payload: UserCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tenant_id: UUID | None = Query(None),
) -> User:
    tid = _effective_tid(actor, tenant_id)
    if actor.is_internal_admin:
        set_app_context(db, user_id=actor.id, tenant_id=tid, is_internal_admin=True)
    user = UserService(db).create_for_tenant(payload, actor, tid)
    db.commit()
    return user


@router.patch("/{user_id}", response_model=UserRead, dependencies=[Depends(verify_csrf)])
def update_user(
    user_id: UUID,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tenant_id: UUID | None = Query(None),
) -> User:
    tid = _effective_tid(actor, tenant_id)
    if actor.is_internal_admin:
        set_app_context(db, user_id=actor.id, tenant_id=tid, is_internal_admin=True)
    user = db.scalar(select(User).where(User.id == user_id))
    if user is None or user.tenant_id != tid:
        raise AppError("User not found", status_code=404, code="user_not_found")
    result = UserService(db).update_for_tenant(user, payload, actor, tid)
    db.commit()
    return result


@router.post("/{user_id}/reset-password", status_code=204, dependencies=[Depends(verify_csrf)])
def reset_password(
    user_id: UUID,
    payload: PasswordReset,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tenant_id: UUID | None = Query(None),
) -> None:
    tid = _effective_tid(actor, tenant_id)
    if actor.is_internal_admin:
        set_app_context(db, user_id=actor.id, tenant_id=tid, is_internal_admin=True)
    user = db.scalar(select(User).where(User.id == user_id))
    if user is None or user.tenant_id != tid:
        raise AppError("User not found", status_code=404, code="user_not_found")
    UserService(db).reset_password(user, payload.new_password, actor, tid)
    db.commit()


@router.post("/{user_id}/roles", status_code=204, dependencies=[Depends(verify_csrf)])
def assign_role(
    user_id: UUID,
    payload: UserRoleChange,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tenant_id: UUID | None = Query(None),
) -> None:
    tid = _effective_tid(actor, tenant_id)
    if actor.is_internal_admin:
        set_app_context(db, user_id=actor.id, tenant_id=tid, is_internal_admin=True)
    user = db.scalar(select(User).where(User.id == user_id))
    if user is None:
        raise AppError("User not found", status_code=404, code="user_not_found")
    UserService(db).assign_role(user, payload.role_id, actor, tid)
    db.commit()


@router.delete("/{user_id}/roles/{role_id}", status_code=204, dependencies=[Depends(verify_csrf)])
def remove_role(
    user_id: UUID,
    role_id: UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tenant_id: UUID | None = Query(None),
) -> None:
    tid = _effective_tid(actor, tenant_id)
    if actor.is_internal_admin:
        set_app_context(db, user_id=actor.id, tenant_id=tid, is_internal_admin=True)
    user = db.scalar(select(User).where(User.id == user_id))
    if user is None:
        raise AppError("User not found", status_code=404, code="user_not_found")
    UserService(db).remove_role(user, role_id, actor, tid)
    db.commit()
