"""add financial statements view permission

Revision ID: 0040_financial_statements_perm
Revises: 0039_forecast_custom_actuals
Create Date: 2026-06-02
"""

from alembic import op
from sqlalchemy import text

revision = "0040_financial_statements_perm"
down_revision = "0039_forecast_custom_actuals"
branch_labels = None
depends_on = None

PERMISSION = ("financial_statements.view", "Xem bo bao cao tai chinh")
ROLE_KEYS = ["tenant_admin", "manager", "accountant_operator", "viewer"]


def upgrade() -> None:
    conn = op.get_bind()
    conn.execute(
        text(
            "INSERT INTO permissions (id, key, description)"
            " VALUES (uuid_generate_v4(), :key, :description)"
            " ON CONFLICT (key) DO UPDATE SET description = EXCLUDED.description"
        ),
        {"key": PERMISSION[0], "description": PERMISSION[1]},
    )

    for role_key in ROLE_KEYS:
        conn.execute(
            text(
                "INSERT INTO role_permissions (id, tenant_id, role_id, permission_id)"
                " SELECT uuid_generate_v4(), NULL, r.id, p.id"
                " FROM roles r CROSS JOIN permissions p"
                " WHERE r.key = :role_key"
                " AND r.tenant_id IS NULL"
                " AND p.key = :permission_key"
                " ON CONFLICT (role_id, permission_id) DO NOTHING"
            ),
            {"role_key": role_key, "permission_key": PERMISSION[0]},
        )


def downgrade() -> None:
    conn = op.get_bind()
    conn.execute(
        text(
            "DELETE FROM role_permissions rp"
            " USING roles r, permissions p"
            " WHERE rp.role_id = r.id"
            " AND rp.permission_id = p.id"
            " AND r.key = ANY(:role_keys)"
            " AND r.tenant_id IS NULL"
            " AND p.key = :permission_key"
        ),
        {"role_keys": ROLE_KEYS, "permission_key": PERMISSION[0]},
    )
