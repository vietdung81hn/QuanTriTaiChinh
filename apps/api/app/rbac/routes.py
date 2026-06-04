from __future__ import annotations

import re
from collections import Counter, defaultdict
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session

from app.audit import hooks as audit_hooks
from app.auth.dependencies import get_current_user, require_internal_admin
from app.core.csrf import verify_csrf
from app.core.errors import AppError
from app.db.context import set_app_context
from app.db.session import get_db
from app.rbac.models import Permission, Role, RolePermission, UserRole
from app.rbac.schemas import PermissionRead, RoleCreate, RoleRead, RoleUpdate
from app.rbac.service import RbacService
from app.users.models import User

roles_router = APIRouter(tags=["rbac"])
permissions_router = APIRouter(tags=["rbac"])

SYSTEM_USER_TYPE_ROLE_KEYS = {"tenant_admin", "manager", "accountant_operator", "viewer"}


def _effective_tid(actor: User, tenant_id: UUID | None) -> UUID:
    if actor.tenant_id is not None:
        return actor.tenant_id
    if actor.is_internal_admin and tenant_id is not None:
        return tenant_id
    raise AppError("Tenant context required", status_code=400, code="tenant_context_required")


def _set_internal_context(db: Session, actor: User, tenant_id: UUID) -> None:
    if actor.is_internal_admin:
        set_app_context(db, user_id=actor.id, tenant_id=tenant_id, is_internal_admin=True)


def _require_user_manager(db: Session, actor: User) -> None:
    if actor.is_internal_admin:
        return
    if not RbacService(db).has_permission(actor, "admin.users.manage"):
        raise AppError("User management permission required", status_code=403, code="user_management_required")


def _permission_group(key: str) -> str:
    prefix = key.split(".", 1)[0]
    return {
        "admin": "Quản trị",
        "ai_analysis": "Trợ lý AI",
        "cashflow": "Dòng tiền",
        "debt": "Công nợ",
        "financial_analysis": "Phân tích tài chính",
        "forecast": "Dự báo dòng tiền",
        "fund_balance": "Số dư quỹ",
        "marketing": "Marketing",
        "financial_statements": "Báo cáo tài chính",
        "report_builder": "Báo cáo theo mẫu",
    }.get(prefix, "Khác")


def _permission_read(permission: Permission) -> PermissionRead:
    return PermissionRead(
        id=permission.id,
        key=permission.key,
        description=permission.description or "",
        group=_permission_group(permission.key),
    )


def _serialize_roles(db: Session, roles: list[Role], tenant_id: UUID) -> list[RoleRead]:
    if not roles:
        return []

    role_ids = [role.id for role in roles]
    permission_rows = db.execute(
        select(RolePermission.role_id, Permission)
        .join(Permission, Permission.id == RolePermission.permission_id)
        .where(RolePermission.role_id.in_(role_ids))
        .order_by(Permission.key)
    ).all()
    permissions_by_role: dict[UUID, list[PermissionRead]] = defaultdict(list)
    for row in permission_rows:
        permissions_by_role[row[0]].append(_permission_read(row[1]))

    count_rows = db.execute(
        select(UserRole.role_id, func.count(UserRole.id))
        .where(UserRole.tenant_id == tenant_id, UserRole.role_id.in_(role_ids))
        .group_by(UserRole.role_id)
    ).all()
    user_counts = Counter({row[0]: row[1] for row in count_rows})

    return [
        RoleRead(
            id=role.id,
            tenant_id=role.tenant_id,
            key=role.key,
            name=role.name,
            is_system=role.is_system,
            permissions=permissions_by_role.get(role.id, []),
            user_count=user_counts.get(role.id, 0),
        )
        for role in roles
    ]


def _normalize_role_key(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")
    return f"custom_{slug[:80] or 'role'}"


def _unique_custom_key(db: Session, tenant_id: UUID, name: str) -> str:
    base = _normalize_role_key(name)
    key = base
    suffix = 2
    while db.scalar(select(Role.id).where(Role.tenant_id == tenant_id, Role.key == key)) is not None:
        key = f"{base}_{suffix}"
        suffix += 1
    return key


def _permission_ids_for_keys(db: Session, keys: list[str]) -> dict[str, UUID]:
    unique_keys = sorted(set(keys))
    if not unique_keys:
        return {}
    rows = db.execute(select(Permission.key, Permission.id).where(Permission.key.in_(unique_keys))).all()
    found = {row[0]: row[1] for row in rows}
    missing = sorted(set(unique_keys) - set(found))
    if missing:
        raise AppError(
            "Unknown permissions",
            status_code=400,
            code="unknown_permissions",
        )
    return found


def _replace_role_permissions(
    db: Session,
    *,
    role: Role,
    tenant_id: UUID,
    permission_keys: list[str],
    actor: User,
) -> None:
    permission_ids = _permission_ids_for_keys(db, permission_keys)
    current_rows = db.execute(
        select(Permission.key, RolePermission.id)
        .join(RolePermission, RolePermission.permission_id == Permission.id)
        .where(RolePermission.role_id == role.id)
    )
    current_keys = {row[0] for row in current_rows}
    new_keys = set(permission_ids)

    db.execute(delete(RolePermission).where(RolePermission.role_id == role.id))
    for key, permission_id in permission_ids.items():
        db.add(RolePermission(tenant_id=tenant_id, role_id=role.id, permission_id=permission_id))

    for key in sorted(new_keys - current_keys):
        audit_hooks.role_permission_granted(
            db,
            tenant_id=tenant_id,
            actor_user_id=actor.id,
            target_id=role.id,
            permission_key=key,
        )
    for key in sorted(current_keys - new_keys):
        audit_hooks.role_permission_revoked(
            db,
            tenant_id=tenant_id,
            actor_user_id=actor.id,
            target_id=role.id,
            permission_key=key,
        )


@permissions_router.get("", response_model=list[PermissionRead])
def list_permissions(
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tenant_id: UUID | None = Query(None),
) -> list[PermissionRead]:
    tid = _effective_tid(actor, tenant_id)
    _set_internal_context(db, actor, tid)
    _require_user_manager(db, actor)
    permissions = db.scalars(select(Permission).order_by(Permission.key)).all()
    return [_permission_read(permission) for permission in permissions]


@roles_router.get("", response_model=list[RoleRead])
def list_roles(
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tenant_id: UUID | None = Query(None),
    include_permissions: bool = Query(False),
) -> list[RoleRead]:
    tid = _effective_tid(actor, tenant_id)
    _set_internal_context(db, actor, tid)
    _require_user_manager(db, actor)
    roles = list(
        db.scalars(
            select(Role)
            .where(or_(Role.tenant_id == tid, Role.tenant_id.is_(None)))
            .order_by(Role.is_system.desc(), Role.name)
        ).all()
    )
    if include_permissions:
        return _serialize_roles(db, roles, tid)
    return [
        RoleRead(id=role.id, tenant_id=role.tenant_id, key=role.key, name=role.name, is_system=role.is_system)
        for role in roles
    ]


@roles_router.post(
    "",
    response_model=RoleRead,
    status_code=201,
    dependencies=[Depends(verify_csrf)],
)
def create_role(
    payload: RoleCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_internal_admin),
    tenant_id: UUID | None = Query(None),
) -> RoleRead:
    tid = _effective_tid(actor, tenant_id)
    _set_internal_context(db, actor, tid)
    role = Role(tenant_id=tid, key=_unique_custom_key(db, tid, payload.name), name=payload.name, is_system=False)
    db.add(role)
    db.flush()
    _replace_role_permissions(db, role=role, tenant_id=tid, permission_keys=payload.permission_keys, actor=actor)
    audit_hooks.role_created(db, tenant_id=tid, actor_user_id=actor.id, target_id=role.id, role_key=role.key)
    db.commit()
    return _serialize_roles(db, [role], tid)[0]


@roles_router.patch(
    "/{role_id}",
    response_model=RoleRead,
    dependencies=[Depends(verify_csrf)],
)
def update_role(
    role_id: UUID,
    payload: RoleUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_internal_admin),
    tenant_id: UUID | None = Query(None),
) -> RoleRead:
    tid = _effective_tid(actor, tenant_id)
    _set_internal_context(db, actor, tid)
    role = db.scalar(select(Role).where(Role.id == role_id, Role.tenant_id == tid))
    if role is None:
        raise AppError("Role not found", status_code=404, code="role_not_found")
    if role.is_system:
        raise AppError("System roles are read-only", status_code=400, code="system_role_readonly")

    changed: list[str] = []
    if payload.name is not None and payload.name != role.name:
        role.name = payload.name
        changed.append("name")
    if payload.permission_keys is not None:
        _replace_role_permissions(db, role=role, tenant_id=tid, permission_keys=payload.permission_keys, actor=actor)
        changed.append("permissions")
    audit_hooks.role_updated(db, tenant_id=tid, actor_user_id=actor.id, target_id=role.id, changed=changed)
    db.commit()
    return _serialize_roles(db, [role], tid)[0]


@roles_router.delete("/{role_id}", status_code=204, dependencies=[Depends(verify_csrf)])
def delete_role(
    role_id: UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(require_internal_admin),
    tenant_id: UUID | None = Query(None),
) -> None:
    tid = _effective_tid(actor, tenant_id)
    _set_internal_context(db, actor, tid)
    role = db.scalar(select(Role).where(Role.id == role_id, Role.tenant_id == tid))
    if role is None:
        raise AppError("Role not found", status_code=404, code="role_not_found")
    if role.is_system or role.tenant_id is None:
        raise AppError("System roles are read-only", status_code=400, code="system_role_readonly")
    assigned = db.scalar(select(func.count(UserRole.id)).where(UserRole.tenant_id == tid, UserRole.role_id == role.id))
    if assigned:
        raise AppError("Role is assigned to users", status_code=409, code="role_in_use")
    role_id_for_audit = role.id
    role_key = role.key
    db.delete(role)
    audit_hooks.role_deleted(db, tenant_id=tid, actor_user_id=actor.id, target_id=role_id_for_audit, role_key=role_key)
    db.commit()


router = roles_router
