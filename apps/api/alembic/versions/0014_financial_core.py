"""financial analysis: plans + rows tables + permissions

Revision ID: 0014_financial_core
Revises: 0013_forecast_sumrow_flow_type
Create Date: 2026-05-20
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy import text
from sqlalchemy.dialects.postgresql import JSONB, UUID

revision = "0014_financial_core"
down_revision = "0013_forecast_sumrow_flow_type"
branch_labels = None
depends_on = None

TENANT_EXPR = "NULLIF(current_setting('app.tenant_id', true), '')::uuid"

PERMISSIONS = [
    ("financial_analysis.view", "View financial analysis module"),
    ("financial_analysis.edit", "Edit financial plans"),
]


def upgrade() -> None:
    op.create_table(
        "financial_plans",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("year", sa.SmallInteger, nullable=False),
        sa.Column("tax_rate", sa.Numeric(5, 2), nullable=False, server_default="20.00"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("tenant_id", "year", name="uq_financial_plans_tenant_year"),
    )
    op.create_index("ix_financial_plans_tenant", "financial_plans", ["tenant_id"])

    op.create_table(
        "financial_plan_rows",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("plan_id", UUID(as_uuid=True), sa.ForeignKey("financial_plans.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.Text, nullable=False),
        sa.Column("row_type", sa.String(10), nullable=False),
        sa.Column("sort_order", sa.SmallInteger, nullable=False),
        # data rows: [{account_code, side, sign}]
        sa.Column("account_config", JSONB, nullable=True),
        # formula rows: expression string with {uuid} placeholders
        sa.Column("formula", sa.Text, nullable=True),
        # monthly plan values (data rows only)
        sa.Column("m01", sa.Numeric(20, 2), nullable=True),
        sa.Column("m02", sa.Numeric(20, 2), nullable=True),
        sa.Column("m03", sa.Numeric(20, 2), nullable=True),
        sa.Column("m04", sa.Numeric(20, 2), nullable=True),
        sa.Column("m05", sa.Numeric(20, 2), nullable=True),
        sa.Column("m06", sa.Numeric(20, 2), nullable=True),
        sa.Column("m07", sa.Numeric(20, 2), nullable=True),
        sa.Column("m08", sa.Numeric(20, 2), nullable=True),
        sa.Column("m09", sa.Numeric(20, 2), nullable=True),
        sa.Column("m10", sa.Numeric(20, 2), nullable=True),
        sa.Column("m11", sa.Numeric(20, 2), nullable=True),
        sa.Column("m12", sa.Numeric(20, 2), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint("row_type IN ('header', 'data', 'formula')", name="ck_financial_plan_rows_type"),
    )
    op.create_index("ix_financial_plan_rows_plan", "financial_plan_rows", ["plan_id"])

    # RLS on financial_plans
    op.execute("ALTER TABLE financial_plans ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE financial_plans FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY financial_plans_tenant ON financial_plans "
        f"USING (tenant_id = {TENANT_EXPR}) WITH CHECK (tenant_id = {TENANT_EXPR})"
    )

    # RLS on financial_plan_rows (via plan_id → financial_plans)
    op.execute("ALTER TABLE financial_plan_rows ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE financial_plan_rows FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY financial_plan_rows_tenant ON financial_plan_rows "
        f"USING (plan_id IN (SELECT id FROM financial_plans WHERE tenant_id = {TENANT_EXPR})) "
        f"WITH CHECK (plan_id IN (SELECT id FROM financial_plans WHERE tenant_id = {TENANT_EXPR}))"
    )

    # Seed permissions
    conn = op.get_bind()
    for key, description in PERMISSIONS:
        conn.execute(
            text(
                "INSERT INTO permissions (id, key, description)"
                " VALUES (uuid_generate_v4(), :key, :description)"
                " ON CONFLICT (key) DO NOTHING"
            ),
            {"key": key, "description": description},
        )


def downgrade() -> None:
    conn = op.get_bind()
    keys = [k for k, _ in PERMISSIONS]
    conn.execute(text("DELETE FROM permissions WHERE key = ANY(:keys)"), {"keys": keys})

    op.execute("DROP POLICY IF EXISTS financial_plan_rows_tenant ON financial_plan_rows")
    op.execute("ALTER TABLE financial_plan_rows DISABLE ROW LEVEL SECURITY")
    op.execute("DROP POLICY IF EXISTS financial_plans_tenant ON financial_plans")
    op.execute("ALTER TABLE financial_plans DISABLE ROW LEVEL SECURITY")

    op.drop_index("ix_financial_plan_rows_plan", table_name="financial_plan_rows")
    op.drop_table("financial_plan_rows")
    op.drop_index("ix_financial_plans_tenant", table_name="financial_plans")
    op.drop_table("financial_plans")
