from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.rbac.models import Permission, Role, RolePermission, UserRole
from app.users.models import User


class RbacService:
    def __init__(self, db: Session) -> None:
        self.db = db
        # Per-request cache only — new instance each request, no TTL needed now.
        # If a cross-request cache is added later, add TTL (e.g. 60 s) and invalidate
        # on role assignment/removal to prevent stale permission sets.
        self._permission_cache: dict[str, set[str]] = {}

    def has_permission(self, user: User, permission_key: str) -> bool:
        return permission_key in self.resolve_all_permissions(user)

    def resolve_all_permissions(self, user: User) -> set[str]:
        cache_key = str(user.id)
        if cache_key in self._permission_cache:
            return self._permission_cache[cache_key]

        if user.is_internal_admin:
            permissions = set(self.db.scalars(select(Permission.key)).all())
            self._permission_cache[cache_key] = permissions
            return permissions

        statement = (
            select(Permission.key)
            .join(RolePermission, RolePermission.permission_id == Permission.id)
            .join(Role, Role.id == RolePermission.role_id)
            .join(UserRole, UserRole.role_id == RolePermission.role_id)
            .where(
                UserRole.user_id == user.id,
                UserRole.tenant_id == user.tenant_id,
                or_(Role.tenant_id == user.tenant_id, Role.tenant_id.is_(None)),
                or_(RolePermission.tenant_id == user.tenant_id, RolePermission.tenant_id.is_(None)),
            )
        )
        permissions = set(self.db.scalars(statement).all())
        self._permission_cache[cache_key] = permissions
        return permissions
