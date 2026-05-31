from sqlalchemy.orm import Session
from sqlalchemy import select

from app.audit import hooks as audit_hooks
from app.db.context import set_app_context
from app.rbac.models import Role, UserRole
from app.security.passwords import hash_password
from app.tenants.models import Tenant
from app.tenants.repository import TenantRepository
from app.tenants.schemas import TenantCreate, TenantUpdate
from app.users.models import User


class TenantService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = TenantRepository(db)

    def create_with_admin(self, payload: TenantCreate, actor: User) -> Tenant:
        tenant = self.repo.add(
            Tenant(
                name=payload.name,
                slug=payload.slug,
                allow_tenant_user_management=payload.allow_tenant_user_management,
                mfa_required_for_admin=payload.mfa_required_for_admin,
            )
        )
        set_app_context(self.db, user_id=actor.id, tenant_id=tenant.id, is_internal_admin=actor.is_internal_admin)
        admin = User(
            tenant_id=tenant.id,
            email=payload.admin_email.lower(),
            full_name=payload.admin_full_name,
            password_hash=hash_password(payload.admin_password),
            is_tenant_admin=True,
            mfa_enabled=payload.mfa_required_for_admin,
            mfa_type="email" if payload.mfa_required_for_admin else None,
        )
        self.db.add(admin)
        audit_hooks.tenant_created(self.db, actor_user_id=actor.id, target_id=tenant.id, slug=tenant.slug)
        self.db.flush()
        tenant_admin_role = self.db.scalar(select(Role).where(Role.key == "tenant_admin", Role.tenant_id.is_(None)))
        if tenant_admin_role is not None:
            assignment = UserRole(tenant_id=tenant.id, user_id=admin.id, role_id=tenant_admin_role.id)
            self.db.add(assignment)
            self.db.flush()
            audit_hooks.role_assigned(
                self.db,
                tenant_id=tenant.id,
                actor_user_id=actor.id,
                target_id=assignment.id,
            )
        return tenant

    def update(self, tenant: Tenant, payload: TenantUpdate, actor: User) -> Tenant:
        changes = payload.model_dump(exclude_unset=True)
        for key, value in changes.items():
            setattr(tenant, key, value)
        set_app_context(self.db, user_id=actor.id, tenant_id=tenant.id, is_internal_admin=actor.is_internal_admin)
        audit_hooks.tenant_updated(
            self.db,
            actor_user_id=actor.id,
            target_id=tenant.id,
            metadata={"fields": sorted(changes.keys())},
        )
        self.db.flush()
        return tenant
