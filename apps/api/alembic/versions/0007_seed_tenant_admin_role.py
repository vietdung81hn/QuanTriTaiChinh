"""seed tenant_admin global role with cashflow permissions

Revision ID: 0007_seed_tenant_admin_role
Revises: 0006_seed_cashflow_permissions
Create Date: 2026-05-15
"""

from alembic import op
from sqlalchemy import text

revision = "0007_seed_tenant_admin_role"
down_revision = "0006_seed_cashflow_permissions"
branch_labels = None
depends_on = None

# Global system role (tenant_id=NULL) so it applies across all tenants.
ROLE_KEY = "tenant_admin"
ROLE_NAME = "Tenant Administrator"

# All permissions granted to tenant_admin by default.
ROLE_PERMISSIONS = [
    "cashflow.view",
    "cashflow.detail.view",
    "fund_balance.view",
    "admin.users.manage",
    "admin.datasource.manage",
    "admin.reports.manage",
]


def upgrade() -> None:
    conn = op.get_bind()

    # Insert role only if it doesn't already exist.
    # ON CONFLICT (tenant_id, key) doesn't fire when tenant_id IS NULL
    # because PostgreSQL treats NULL != NULL in unique constraints.
    conn.execute(
        text(
            "INSERT INTO roles (id, tenant_id, key, name, is_system)"
            " SELECT uuid_generate_v4(), NULL, :key, :name, true"
            " WHERE NOT EXISTS ("
            "   SELECT 1 FROM roles WHERE key = :key AND tenant_id IS NULL"
            " )"
        ),
        {"key": ROLE_KEY, "name": ROLE_NAME},
    )

    # Fetch the role id (whether just inserted or pre-existing).
    role_id = conn.scalar(
        text("SELECT id FROM roles WHERE key = :key AND tenant_id IS NULL"),
        {"key": ROLE_KEY},
    )

    # Assign each permission (idempotent via ON CONFLICT).
    for perm_key in ROLE_PERMISSIONS:
        conn.execute(
            text(
                "INSERT INTO role_permissions (id, tenant_id, role_id, permission_id)"
                " SELECT uuid_generate_v4(), NULL, :role_id, p.id"
                " FROM permissions p WHERE p.key = :perm_key"
                " ON CONFLICT (role_id, permission_id) DO NOTHING"
            ),
            {"role_id": role_id, "perm_key": perm_key},
        )


def downgrade() -> None:
    conn = op.get_bind()
    # CASCADE on role_permissions means deleting the role removes assignments too.
    conn.execute(
        text("DELETE FROM roles WHERE key = :key AND tenant_id IS NULL"),
        {"key": ROLE_KEY},
    )
