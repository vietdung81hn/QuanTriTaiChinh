from uuid import uuid4

import pytest
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.users.models import User
from app.users.service import UserService


def _set_tenant(db: Session, tenant_id) -> None:
    db.execute(text("SELECT set_config('app.tenant_id', :tenant_id, true)"), {"tenant_id": str(tenant_id)})


def _seed_role(db: Session, *, key: str, name: str, permission_keys: list[str], tenant_id=None):
    role_id = uuid4()
    db.execute(
        text(
            """
            INSERT INTO roles (id, tenant_id, key, name, is_system)
            VALUES (:id, :tenant_id, :key, :name, :is_system)
            """
        ),
        {"id": role_id, "tenant_id": tenant_id, "key": key, "name": name, "is_system": tenant_id is None},
    )
    for permission_key in permission_keys:
        db.execute(
            text(
                """
                INSERT INTO permissions (id, key, description)
                VALUES (uuid_generate_v4(), :key, :key)
                ON CONFLICT (key) DO NOTHING
                """
            ),
            {"key": permission_key},
        )
        db.execute(
            text(
                """
                INSERT INTO role_permissions (id, tenant_id, role_id, permission_id)
                SELECT uuid_generate_v4(), :tenant_id, :role_id, p.id
                FROM permissions p
                WHERE p.key = :key
                ON CONFLICT (role_id, permission_id) DO NOTHING
                """
            ),
            {"tenant_id": tenant_id, "role_id": role_id, "key": permission_key},
        )
    return role_id


def _seed_user(db: Session, *, tenant_id, email: str, is_tenant_admin: bool = False):
    user_id = uuid4()
    db.execute(
        text(
            """
            INSERT INTO users (id, tenant_id, email, full_name, password_hash, is_tenant_admin)
            VALUES (:id, :tenant_id, :email, :full_name, 'hash', :is_tenant_admin)
            """
        ),
        {"id": user_id, "tenant_id": tenant_id, "email": email, "full_name": email, "is_tenant_admin": is_tenant_admin},
    )
    db.flush()
    user = db.get(User, user_id)
    assert user is not None
    return user


def test_tenant_admin_cannot_assign_tenant_admin_or_admin_permission_roles(db_session: Session) -> None:
    tenant_id = uuid4()
    db_session.execute(
        text("INSERT INTO tenants (id, name, slug) VALUES (:id, 'RBAC Tenant', 'rbac-tenant')"),
        {"id": tenant_id},
    )
    _set_tenant(db_session, tenant_id)
    actor = _seed_user(db_session, tenant_id=tenant_id, email="admin@example.com", is_tenant_admin=True)
    target = _seed_user(db_session, tenant_id=tenant_id, email="target@example.com")
    tenant_admin_role = _seed_role(
        db_session,
        key="tenant_admin",
        name="Tenant Admin",
        permission_keys=["admin.users.manage"],
    )
    admin_custom_role = _seed_role(
        db_session,
        key="custom_admin_ops",
        name="Admin Ops",
        permission_keys=["cashflow.view", "admin.datasource.manage"],
        tenant_id=tenant_id,
    )
    viewer_role = _seed_role(
        db_session,
        key="viewer",
        name="Viewer",
        permission_keys=["cashflow.view"],
    )
    db_session.execute(
        text(
            """
            INSERT INTO user_roles (id, tenant_id, user_id, role_id)
            VALUES (uuid_generate_v4(), :tenant_id, :user_id, :role_id)
            """
        ),
        {"tenant_id": tenant_id, "user_id": actor.id, "role_id": tenant_admin_role},
    )
    db_session.flush()

    service = UserService(db_session)

    with pytest.raises(AppError) as exc:
        service.assign_role(target, tenant_admin_role, actor, tenant_id)
    assert exc.value.code == "role_not_assignable"

    with pytest.raises(AppError) as exc:
        service.assign_role(target, admin_custom_role, actor, tenant_id)
    assert exc.value.code == "role_not_assignable"

    assignment = service.assign_role(target, viewer_role, actor, tenant_id)
    assert assignment.user_id == target.id
