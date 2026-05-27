"""app_kpi_checkpoints: bi-weekly KPI checkpoints with notes

Revision ID: 0025_app_kpi_checkpoints
Revises: 0024_mkt_pnl_columns
Create Date: 2026-05-26

Stores intra-month KPI checkpoints (e.g. 1–9, 1–16 of each month) matching the
T4/T5 sheets in Marketting.xlsx. Each row is keyed by (app_id, year, month,
cutoff_day) so multiple checkpoints can coexist within the same month at
different day boundaries.

Tenancy is enforced via RLS through app_portfolio.tenant_id (same pattern as
app_monthly_performance).
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision = "0025_app_kpi_checkpoints"
down_revision = "0024_mkt_pnl_columns"
branch_labels = None
depends_on = None

TENANT_EXPR = "NULLIF(current_setting('app.tenant_id', true), '')::uuid"


def upgrade() -> None:
    op.create_table(
        "app_kpi_checkpoints",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("app_id", UUID(as_uuid=True), sa.ForeignKey("app_portfolio.id", ondelete="CASCADE"), nullable=False),
        sa.Column("year", sa.SmallInteger, nullable=False),
        sa.Column("month", sa.SmallInteger, nullable=False),
        sa.Column("cutoff_day", sa.SmallInteger, nullable=False),
        sa.Column("actual_value", sa.Numeric(18, 2), nullable=False, server_default="0"),
        sa.Column("actual_value_oc", sa.Numeric(18, 2), nullable=True),
        sa.Column("plan_per_day", sa.Numeric(18, 2), nullable=True),
        sa.Column("achievement_pct", sa.Numeric(6, 2), nullable=True),
        sa.Column("note", sa.Text, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("app_id", "year", "month", "cutoff_day", name="uq_kpi_checkpoint"),
        sa.CheckConstraint("year BETWEEN 2000 AND 2100", name="ck_kpi_chkpt_year"),
        sa.CheckConstraint("month BETWEEN 1 AND 12", name="ck_kpi_chkpt_month"),
        sa.CheckConstraint("cutoff_day BETWEEN 1 AND 31", name="ck_kpi_chkpt_day"),
    )
    op.create_index(
        "ix_kpi_chkpt_period",
        "app_kpi_checkpoints",
        ["app_id", "year", "month"],
    )

    op.execute("ALTER TABLE app_kpi_checkpoints ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE app_kpi_checkpoints FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY app_kpi_chkpt_tenant ON app_kpi_checkpoints "
        f"USING (app_id IN (SELECT id FROM app_portfolio WHERE tenant_id = {TENANT_EXPR})) "
        f"WITH CHECK (app_id IN (SELECT id FROM app_portfolio WHERE tenant_id = {TENANT_EXPR}))"
    )


def downgrade() -> None:
    op.execute("DROP POLICY IF EXISTS app_kpi_chkpt_tenant ON app_kpi_checkpoints")
    op.execute("ALTER TABLE app_kpi_checkpoints DISABLE ROW LEVEL SECURITY")
    op.drop_index("ix_kpi_chkpt_period", table_name="app_kpi_checkpoints")
    op.drop_table("app_kpi_checkpoints")
