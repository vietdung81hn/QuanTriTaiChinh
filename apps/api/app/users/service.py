from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.audit import hooks as audit_hooks
from app.core.errors import AppError
from app.rbac.models import Permission, Role, RolePermission, UserRole
from app.rbac.service import RbacService
from app.security.passwords import hash_password, verify_password
from app.tenants.models import Tenant
from app.users.models import User
from app.users.schemas import UserCreate, UserUpdate


class UserService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_for_tenant(self, tenant_id) -> list[User]:
        return list(self.db.scalars(select(User).where(User.tenant_id == tenant_id).order_by(User.email)))

    def create_for_tenant(self, payload: UserCreate, actor: User, tenant_id: UUID | None = None) -> User:
        resolved_tid = self._resolve_tenant(actor, tenant_id)
        self.require_user_manager(actor)
        if payload.is_tenant_admin and not actor.is_internal_admin:
            raise AppError("Internal admin required", status_code=403, code="internal_admin_required")
        tenant = self.db.get(Tenant, resolved_tid)
        if tenant is None:
            raise AppError("Tenant not found", status_code=404, code="tenant_not_found")
        if not actor.is_internal_admin and not (tenant and tenant.allow_tenant_user_management):
            raise AppError("Tenant user management is disabled", status_code=403, code="user_management_disabled")
        user = User(
            tenant_id=resolved_tid,
            email=payload.email.lower(),
            full_name=payload.full_name,
            password_hash=hash_password(payload.password),
            is_tenant_admin=payload.is_tenant_admin,
            mfa_enabled=bool(payload.is_tenant_admin and tenant and tenant.mfa_required_for_admin),
            mfa_type="email" if payload.is_tenant_admin and tenant and tenant.mfa_required_for_admin else None,
        )
        self.db.add(user)
        self.db.flush()
        if payload.is_tenant_admin:
            self._assign_system_role(user, "tenant_admin", actor, resolved_tid)
        audit_hooks.user_created(
            self.db,
            tenant_id=resolved_tid,
            actor_user_id=actor.id,
            target_id=user.id,
        )
        return user

    def update_for_tenant(self, user: User, payload: UserUpdate, actor: User, tenant_id: UUID) -> User:
        self.require_user_manager(actor)
        changes = payload.model_dump(exclude_unset=True)
        if "is_tenant_admin" in changes and not actor.is_internal_admin:
            raise AppError("Internal admin required", status_code=403, code="internal_admin_required")
        for key, value in changes.items():
            setattr(user, key, value)
        if "is_tenant_admin" in changes:
            if changes["is_tenant_admin"]:
                self._assign_system_role(user, "tenant_admin", actor, tenant_id)
            else:
                self._remove_system_role(user, "tenant_admin", actor, tenant_id)
        audit_hooks.user_updated(
            self.db,
            tenant_id=tenant_id,
            actor_user_id=actor.id,
            target_id=user.id,
            metadata={"fields": sorted(changes.keys())},
        )
        self.db.flush()
        return user

    def change_password(self, user: User, current: str, new_password: str) -> None:
        if not verify_password(current, user.password_hash):
            raise AppError("Mật khẩu hiện tại không đúng", status_code=400, code="invalid_password")
        user.password_hash = hash_password(new_password)
        audit_hooks.password_changed(
            self.db,
            tenant_id=user.tenant_id,
            actor_user_id=user.id,
            target_id=user.id,
        )
        self.db.flush()

    def reset_password(self, user: User, new_password: str, actor: User, tid: UUID) -> None:
        self.require_user_manager(actor)
        user.password_hash = hash_password(new_password)
        user.must_change_password = True
        audit_hooks.password_reset(
            self.db,
            tenant_id=tid,
            actor_user_id=actor.id,
            target_id=user.id,
        )
        self.db.flush()

    def assign_role(self, user: User, role_id, actor: User, effective_tid: UUID | None = None) -> UserRole:
        resolved_tid = self._resolve_tenant(actor, effective_tid)
        if user.tenant_id != resolved_tid:
            raise AppError("User not found", status_code=404, code="user_not_found")
        self.require_user_manager(actor)
        role = self.db.get(Role, role_id)
        if role is None or role.tenant_id not in (None, resolved_tid):
            raise AppError("Role not found", status_code=404, code="role_not_found")
        if not actor.is_internal_admin and not self._is_tenant_assignable_role(role, resolved_tid):
            raise AppError("Role cannot be assigned by tenant admin", status_code=403, code="role_not_assignable")
        existing = self.db.scalar(
            select(UserRole).where(
                UserRole.tenant_id == resolved_tid,
                UserRole.user_id == user.id,
                UserRole.role_id == role_id,
            )
        )
        if existing:
            return existing
        assignment = UserRole(tenant_id=resolved_tid, user_id=user.id, role_id=role_id)
        self.db.add(assignment)
        self.db.flush()
        audit_hooks.role_assigned(
            self.db,
            tenant_id=resolved_tid,
            actor_user_id=actor.id,
            target_id=assignment.id,
        )
        return assignment

    def remove_role(self, user: User, role_id, actor: User, effective_tid: UUID | None = None) -> None:
        resolved_tid = self._resolve_tenant(actor, effective_tid)
        if user.tenant_id != resolved_tid:
            raise AppError("User not found", status_code=404, code="user_not_found")
        self.require_user_manager(actor)
        role = self.db.get(Role, role_id)
        if role is None or role.tenant_id not in (None, resolved_tid):
            raise AppError("Role not found", status_code=404, code="role_not_found")
        if not actor.is_internal_admin and not self._is_tenant_assignable_role(role, resolved_tid):
            raise AppError("Role cannot be removed by tenant admin", status_code=403, code="role_not_assignable")
        assignment = self.db.scalar(
            select(UserRole).where(
                UserRole.tenant_id == resolved_tid,
                UserRole.user_id == user.id,
                UserRole.role_id == role_id,
            )
        )
        if assignment is None:
            raise AppError("Role assignment not found", status_code=404, code="role_assignment_not_found")
        assignment_id = assignment.id
        self.db.delete(assignment)
        audit_hooks.role_removed(
            self.db,
            tenant_id=resolved_tid,
            actor_user_id=actor.id,
            target_id=assignment_id,
        )
        self.db.flush()

    def _resolve_tenant(self, actor: User, explicit_tid: UUID | None) -> UUID:
        if actor.tenant_id is not None:
            return actor.tenant_id
        if actor.is_internal_admin and explicit_tid is not None:
            return explicit_tid
        raise AppError("Tenant context required", status_code=400, code="tenant_context_required")

    def require_user_manager(self, actor: User) -> None:
        if actor.is_internal_admin:
            return
        if actor.tenant_id is None:
            raise AppError("Tenant context required", status_code=400, code="tenant_context_required")
        if not RbacService(self.db).has_permission(actor, "admin.users.manage"):
            raise AppError("User management permission required", status_code=403, code="user_management_required")

    def _is_tenant_assignable_role(self, role: Role, tenant_id: UUID) -> bool:
        if role.key == "tenant_admin":
            return False
        permission_keys = set(
            self.db.scalars(
                select(Permission.key)
                .join(RolePermission, RolePermission.permission_id == Permission.id)
                .where(
                    RolePermission.role_id == role.id,
                    or_(RolePermission.tenant_id == tenant_id, RolePermission.tenant_id.is_(None)),
                )
            )
        )
        return not any(key.startswith("admin.") for key in permission_keys)

    def _assign_system_role(self, user: User, role_key: str, actor: User, tenant_id: UUID) -> None:
        role = self.db.scalar(select(Role).where(Role.key == role_key, Role.tenant_id.is_(None)))
        if role is None:
            return
        existing = self.db.scalar(
            select(UserRole).where(
                UserRole.tenant_id == tenant_id,
                UserRole.user_id == user.id,
                UserRole.role_id == role.id,
            )
        )
        if existing:
            return
        assignment = UserRole(tenant_id=tenant_id, user_id=user.id, role_id=role.id)
        self.db.add(assignment)
        self.db.flush()
        audit_hooks.role_assigned(
            self.db,
            tenant_id=tenant_id,
            actor_user_id=actor.id,
            target_id=assignment.id,
        )

    def _remove_system_role(self, user: User, role_key: str, actor: User, tenant_id: UUID) -> None:
        role = self.db.scalar(select(Role).where(Role.key == role_key, Role.tenant_id.is_(None)))
        if role is None:
            return
        assignment = self.db.scalar(
            select(UserRole).where(
                UserRole.tenant_id == tenant_id,
                UserRole.user_id == user.id,
                UserRole.role_id == role.id,
            )
        )
        if assignment is None:
            return
        assignment_id = assignment.id
        self.db.delete(assignment)
        audit_hooks.role_removed(
            self.db,
            tenant_id=tenant_id,
            actor_user_id=actor.id,
            target_id=assignment_id,
        )
