from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.audit import hooks as audit_hooks
from app.core.errors import AppError
from app.rbac.models import Role, UserRole
from app.security.passwords import hash_password
from app.tenants.models import Tenant
from app.users.models import User
from app.users.schemas import UserCreate, UserUpdate


class UserService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_for_tenant(self, tenant_id) -> list[User]:
        return list(self.db.scalars(select(User).where(User.tenant_id == tenant_id).order_by(User.email)))

    def create_for_tenant(self, payload: UserCreate, actor: User) -> User:
        self._require_user_manager(actor)
        tenant = self.db.get(Tenant, actor.tenant_id)
        if not actor.is_internal_admin and not (tenant and tenant.allow_tenant_user_management):
            raise AppError("Tenant user management is disabled", status_code=403, code="user_management_disabled")
        user = User(
            tenant_id=actor.tenant_id,
            email=payload.email.lower(),
            full_name=payload.full_name,
            password_hash=hash_password(payload.password),
            is_tenant_admin=payload.is_tenant_admin,
            mfa_enabled=bool(payload.is_tenant_admin and tenant and tenant.mfa_required_for_admin),
            mfa_type="email" if payload.is_tenant_admin and tenant and tenant.mfa_required_for_admin else None,
        )
        self.db.add(user)
        self.db.flush()
        audit_hooks.user_created(
            self.db,
            tenant_id=actor.tenant_id,
            actor_user_id=actor.id,
            target_id=user.id,
        )
        return user

    def update_for_tenant(self, user: User, payload: UserUpdate, actor: User, tenant_id: UUID) -> User:
        if not actor.is_internal_admin and not actor.is_tenant_admin:
            raise AppError("Tenant admin required", status_code=403, code="tenant_admin_required")
        changes = payload.model_dump(exclude_unset=True)
        for key, value in changes.items():
            setattr(user, key, value)
        audit_hooks.user_updated(
            self.db,
            tenant_id=tenant_id,
            actor_user_id=actor.id,
            target_id=user.id,
            metadata={"fields": sorted(changes.keys())},
        )
        self.db.flush()
        return user

    def assign_role(self, user: User, role_id, actor: User, effective_tid: UUID | None = None) -> UserRole:
        resolved_tid = self._resolve_tenant(actor, effective_tid)
        if user.tenant_id != resolved_tid:
            raise AppError("User not found", status_code=404, code="user_not_found")
        if not actor.is_internal_admin and not actor.is_tenant_admin:
            raise AppError("Tenant admin required", status_code=403, code="tenant_admin_required")
        role = self.db.get(Role, role_id)
        if role is None or role.tenant_id not in (None, resolved_tid):
            raise AppError("Role not found", status_code=404, code="role_not_found")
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
        if not actor.is_internal_admin and not actor.is_tenant_admin:
            raise AppError("Tenant admin required", status_code=403, code="tenant_admin_required")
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

    def _require_user_manager(self, actor: User) -> None:
        if actor.tenant_id is None:
            raise AppError("Tenant context required", status_code=400, code="tenant_context_required")
        if not actor.is_internal_admin and not actor.is_tenant_admin:
            raise AppError("Tenant admin required", status_code=403, code="tenant_admin_required")
