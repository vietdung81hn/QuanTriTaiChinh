"""financial statements: tenant-wide hidden rows + manage permission

Revision ID: 0041_fs_hidden_rows
Revises: 0040_financial_statements_perm
Create Date: 2026-06-04
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy import text
from sqlalchemy.dialects.postgresql import UUID

revision = "0041_fs_hidden_rows"
down_revision = "0040_financial_statements_perm"
branch_labels = None
depends_on = None

TENANT_EXPR = "NULLIF(current_setting('app.tenant_id', true), '')::uuid"

PERMISSION = ("financial_statements.manage_hidden_rows", "Quan ly an/hien dong bao cao tai chinh")
ROLE_KEYS = ["tenant_admin"]


def upgrade() -> None:
    op.create_table(
        "financial_statement_hidden_rows",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("report_code", sa.String(10), nullable=False),
        sa.Column("row_key", sa.String(200), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("tenant_id", "report_code", "row_key", name="uq_fs_hidden_rows_tenant_report_key"),
    )
    op.create_index(
        "ix_fs_hidden_rows_tenant_report",
        "financial_statement_hidden_rows",
        ["tenant_id", "report_code"],
    )

    op.execute("ALTER TABLE financial_statement_hidden_rows ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE financial_statement_hidden_rows FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY financial_statement_hidden_rows_tenant ON financial_statement_hidden_rows "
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

    op.execute("DROP POLICY IF EXISTS financial_statement_hidden_rows_tenant ON financial_statement_hidden_rows")
    op.execute("ALTER TABLE financial_statement_hidden_rows DISABLE ROW LEVEL SECURITY")
    op.drop_index("ix_fs_hidden_rows_tenant_report", table_name="financial_statement_hidden_rows")
    op.drop_table("financial_statement_hidden_rows")
