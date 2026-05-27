"""financial analysis: scenarios table

Revision ID: 0015_financial_scenarios
Revises: 0014_financial_core
Create Date: 2026-05-20
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision = "0015_financial_scenarios"
down_revision = "0014_financial_core"
branch_labels = None
depends_on = None

TENANT_EXPR = "NULLIF(current_setting('app.tenant_id', true), '')::uuid"


def upgrade() -> None:
    op.create_table(
        "financial_scenarios",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("plan_id", UUID(as_uuid=True), sa.ForeignKey("financial_plans.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.Text, nullable=False, server_default="'Kịch bản'"),
        sa.Column("base_type", sa.String(10), nullable=False, server_default="'plan'"),
        sa.Column("adj_revenue", sa.Numeric(8, 2), nullable=True),
        sa.Column("adj_cogs", sa.Numeric(8, 2), nullable=True),
        sa.Column("adj_opex", sa.Numeric(8, 2), nullable=True),
        sa.Column("adj_fin_income", sa.Numeric(8, 2), nullable=True),
        sa.Column("adj_fin_expense", sa.Numeric(8, 2), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint("base_type IN ('plan', 'actual')", name="ck_financial_scenarios_base_type"),
    )
    op.create_index("ix_financial_scenarios_plan", "financial_scenarios", ["plan_id"])

    op.execute("ALTER TABLE financial_scenarios ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE financial_scenarios FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY financial_scenarios_tenant ON financial_scenarios "
        f"USING (plan_id IN (SELECT id FROM financial_plans WHERE tenant_id = {TENANT_EXPR})) "
        f"WITH CHECK (plan_id IN (SELECT id FROM financial_plans WHERE tenant_id = {TENANT_EXPR}))"
    )


def downgrade() -> None:
    op.execute("DROP POLICY IF EXISTS financial_scenarios_tenant ON financial_scenarios")
    op.execute("ALTER TABLE financial_scenarios DISABLE ROW LEVEL SECURITY")
    op.drop_index("ix_financial_scenarios_plan", table_name="financial_scenarios")
    op.drop_table("financial_scenarios")
