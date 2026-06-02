from uuid import uuid4

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.devtools.seed_foundation import DEFAULT_PERMISSIONS, ROLE_PRESETS
from app.rbac.routes import _permission_group
from app.rbac.service import RbacService
from app.users.models import User


def test_report_builder_permissions_are_seeded_for_tenant_admin_preset() -> None:
    permission_keys = {key for key, _ in DEFAULT_PERMISSIONS}
    assert {"report_builder.view", "report_builder.edit"}.issubset(permission_keys)

    tenant_admin_permissions = set(ROLE_PRESETS["tenant_admin"][1])
    assert {"report_builder.view", "report_builder.edit"}.issubset(tenant_admin_permissions)


def test_report_builder_permission_group_label() -> None:
    assert _permission_group("report_builder.view") == "Báo cáo theo mẫu"


def test_rbac_resolves_tenant_and_global_role_permissions(db_session: Session) -> None:
    tenant_id = uuid4()
    user_id = uuid4()
    tenant_role_id = uuid4()
    global_role_id = uuid4()
    tenant_permission_id = uuid4()
    global_permission_id = uuid4()
    db_session.execute(
        text("INSERT INTO tenants (id, name, slug) VALUES (:id, 'RBAC Tenant', 'rbac-tenant')"),
        {"id": tenant_id},
    )
    db_session.execute(text("SELECT set_config('app.tenant_id', :tenant_id, true)"), {"tenant_id": str(tenant_id)})
    db_session.execute(
        text(
            """
            INSERT INTO users (id, tenant_id, email, full_name, password_hash)
            VALUES (:id, :tenant_id, 'rbac@example.com', 'RBAC User', 'hash')
            """
        ),
        {"id": user_id, "tenant_id": tenant_id},
    )
    db_session.execute(
        text(
            """
            INSERT INTO roles (id, tenant_id, key, name)
            VALUES
                (:tenant_role_id, :tenant_id, 'tenant-viewer', 'Tenant Viewer'),
                (:global_role_id, NULL, 'global-viewer', 'Global Viewer')
            """
        ),
        {"tenant_role_id": tenant_role_id, "global_role_id": global_role_id, "tenant_id": tenant_id},
    )
    db_session.execute(
        text(
            """
            INSERT INTO permissions (id, key, description)
            VALUES
                (:tenant_permission_id, 'tenant.report.view', 'Tenant report view'),
                (:global_permission_id, 'global.report.view', 'Global report view')
            """
        ),
        {"tenant_permission_id": tenant_permission_id, "global_permission_id": global_permission_id},
    )
    db_session.execute(
        text(
            """
            INSERT INTO role_permissions (tenant_id, role_id, permission_id)
            VALUES
                (:tenant_id, :tenant_role_id, :tenant_permission_id),
                (NULL, :global_role_id, :global_permission_id)
            """
        ),
        {
            "tenant_id": tenant_id,
            "tenant_role_id": tenant_role_id,
            "global_role_id": global_role_id,
            "tenant_permission_id": tenant_permission_id,
            "global_permission_id": global_permission_id,
        },
    )
    db_session.execute(
        text(
            """
            INSERT INTO user_roles (tenant_id, user_id, role_id)
            VALUES
                (:tenant_id, :user_id, :tenant_role_id),
                (:tenant_id, :user_id, :global_role_id)
            """
        ),
        {
            "tenant_id": tenant_id,
            "user_id": user_id,
            "tenant_role_id": tenant_role_id,
            "global_role_id": global_role_id,
        },
    )
    db_session.flush()
    user = db_session.get(User, user_id)
    assert user is not None

    permissions = RbacService(db_session).resolve_all_permissions(user)

    assert permissions == {"tenant.report.view", "global.report.view"}
