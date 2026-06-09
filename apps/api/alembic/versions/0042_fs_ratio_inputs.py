"""financial statements: ratio manual inputs + edit permission

Revision ID: 0042_fs_ratio_inputs
Revises: 0041_fs_hidden_rows
Create Date: 2026-06-04
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy import text
from sqlalchemy.dialects.postgresql import UUID

revision = "0042_fs_ratio_inputs"
down_revision = "0041_fs_hidden_rows"
branch_labels = None
depends_on = None

TENANT_EXPR = "NULLIF(current_setting('app.tenant_id', true), '')::uuid"

PERMISSION = ("financial_statements.edit_ratio_inputs", "Nhap chi so thi truong bao cao ty so")
ROLE_KEYS = ["tenant_admin", "manager", "accountant_operator"]


def upgrade() -> None:
    op.create_table(
        "financial_statement_ratio_inputs",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("year", sa.Integer, nullable=False),
        sa.Column("period_key", sa.String(10), nullable=False),
        sa.Column("metric_key", sa.String(30), nullable=False),
        sa.Column("value", sa.Numeric(20, 4), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint(
            "tenant_id", "year", "period_key", "metric_key", name="uq_fs_ratio_inputs_tenant_period_metric"
        ),
    )
    op.create_index(
        "ix_fs_ratio_inputs_tenant_year",
        "financial_statement_ratio_inputs",
        ["tenant_id", "year"],
    )

    op.execute("ALTER TABLE financial_statement_ratio_inputs ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE financial_statement_ratio_inputs FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY financial_statement_ratio_inputs_tenant ON financial_statement_ratio_inputs "
        f"USING (tenant_id = {TENANT_EXPR}) WITH CHECK (tenant_id = {TENANT_EXPR})"
    )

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
    conn.execute(text("DELETE FROM permissions WHERE key = :key"), {"key": PERMISSION[0]})

    op.execute("DROP POLICY IF EXISTS financial_statement_ratio_inputs_tenant ON financial_statement_ratio_inputs")
    op.execute("ALTER TABLE financial_statement_ratio_inputs DISABLE ROW LEVEL SECURITY")
    op.drop_index("ix_fs_ratio_inputs_tenant_year", table_name="financial_statement_ratio_inputs")
    op.drop_table("financial_statement_ratio_inputs")
