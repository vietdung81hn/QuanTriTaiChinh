"""marketing analytics: app_portfolio, app_monthly_performance, scenarios, campaigns

Revision ID: 0019_marketing_analytics_tables
Revises: 0018_financial_flow_type
Create Date: 2026-05-22
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy import text
from sqlalchemy.dialects.postgresql import UUID

revision = "0019_marketing_analytics_tables"
down_revision = "0018_financial_flow_type"
branch_labels = None
depends_on = None

TENANT_EXPR = "NULLIF(current_setting('app.tenant_id', true), '')::uuid"

PERMISSIONS = [
    ("marketing.view", "View marketing analytics dashboard"),
    ("marketing.edit", "Edit marketing data and campaigns"),
]


def upgrade() -> None:
    # --- app_portfolio ---
    op.create_table(
        "app_portfolio",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("code", sa.String(20), nullable=False),
        sa.Column("name", sa.Text, nullable=False, server_default=""),
        sa.Column("category", sa.Text, nullable=False),
        sa.Column("monetization_model", sa.Text, nullable=False, server_default="iap"),
        sa.Column("status", sa.Text, nullable=False, server_default="active"),
        sa.Column("launch_date", sa.Date, nullable=True),
        sa.Column("notes", sa.Text, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("tenant_id", "code", name="uq_app_portfolio_tenant_code"),
        sa.CheckConstraint(
            "category IN ('iap_pure','hybrid','old','new','discontinued')",
            name="ck_app_portfolio_category",
        ),
        sa.CheckConstraint(
            "monetization_model IN ('iap','ads','hybrid')",
            name="ck_app_portfolio_model",
        ),
        sa.CheckConstraint(
            "status IN ('active','discontinued','paused')",
            name="ck_app_portfolio_status",
        ),
    )
    op.create_index("ix_app_portfolio_tenant", "app_portfolio", ["tenant_id"])

    # --- app_monthly_performance ---
    op.create_table(
        "app_monthly_performance",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("app_id", UUID(as_uuid=True), sa.ForeignKey("app_portfolio.id", ondelete="CASCADE"), nullable=False),
        sa.Column("year", sa.SmallInteger, nullable=False),
        sa.Column("month", sa.SmallInteger, nullable=False),
        sa.Column("revenue_actual", sa.Numeric(18, 2), nullable=False, server_default="0"),
        sa.Column("revenue_plan", sa.Numeric(18, 2), nullable=False, server_default="0"),
        sa.Column("spend_actual", sa.Numeric(18, 2), nullable=False, server_default="0"),
        sa.Column("spend_plan", sa.Numeric(18, 2), nullable=False, server_default="0"),
        sa.Column("kpi_target_days", sa.SmallInteger, nullable=True),
        sa.Column("kpi_actual_days", sa.SmallInteger, nullable=True),
        sa.Column("kpi_achievement_pct", sa.Numeric(6, 2), nullable=True),
        sa.Column("period_mid_actual", sa.Numeric(18, 2), nullable=True),
        sa.Column("notes", sa.Text, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("app_id", "year", "month", name="uq_app_monthly_perf"),
        sa.CheckConstraint("year BETWEEN 2000 AND 2100", name="ck_amp_year"),
        sa.CheckConstraint("month BETWEEN 1 AND 12", name="ck_amp_month"),
    )
    op.create_index("ix_amp_app_year_month", "app_monthly_performance", ["app_id", "year", "month"])
    op.create_index("ix_amp_year_month", "app_monthly_performance", ["year", "month"])

    # --- marketing_scenarios ---
    op.create_table(
        "marketing_scenarios",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.Text, nullable=False),
        sa.Column("type", sa.Text, nullable=False, server_default="custom"),
        sa.Column("version", sa.SmallInteger, nullable=False, server_default="1"),
        sa.Column("period_start", sa.Date, nullable=False),
        sa.Column("period_end", sa.Date, nullable=False),
        sa.Column("is_active", sa.Boolean, nullable=False, server_default="false"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint(
            "type IN ('safe','light_growth','aggressive','custom')",
            name="ck_marketing_scenarios_type",
        ),
    )
    op.create_index("ix_marketing_scenarios_tenant", "marketing_scenarios", ["tenant_id", "is_active"])

    # --- scenario_lines ---
    op.create_table(
        "scenario_lines",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("scenario_id", UUID(as_uuid=True), sa.ForeignKey("marketing_scenarios.id", ondelete="CASCADE"), nullable=False),
        sa.Column("app_id", UUID(as_uuid=True), sa.ForeignKey("app_portfolio.id", ondelete="CASCADE"), nullable=False),
        sa.Column("year", sa.SmallInteger, nullable=False),
        sa.Column("month", sa.SmallInteger, nullable=False),
        sa.Column("revenue_projected", sa.Numeric(18, 2), nullable=False, server_default="0"),
        sa.Column("spend_projected", sa.Numeric(18, 2), nullable=False, server_default="0"),
        sa.Column("growth_factor", sa.Numeric(6, 4), nullable=False, server_default="1.0000"),
        sa.UniqueConstraint("scenario_id", "app_id", "year", "month", name="uq_scenario_lines"),
    )
    op.create_index("ix_scenario_lines_scenario", "scenario_lines", ["scenario_id"])

    # --- marketing_campaigns ---
    op.create_table(
        "marketing_campaigns",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("app_id", UUID(as_uuid=True), sa.ForeignKey("app_portfolio.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.Text, nullable=False),
        sa.Column("start_date", sa.Date, nullable=False),
        sa.Column("end_date", sa.Date, nullable=True),
        sa.Column("budget_plan", sa.Numeric(18, 2), nullable=False, server_default="0"),
        sa.Column("spend_actual", sa.Numeric(18, 2), nullable=False, server_default="0"),
        sa.Column("revenue_target", sa.Numeric(18, 2), nullable=False, server_default="0"),
        sa.Column("objective", sa.Text, nullable=True),
        sa.Column("status", sa.Text, nullable=False, server_default="planned"),
        sa.Column("notes", sa.Text, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint(
            "objective IS NULL OR objective IN ('launch','growth','retention','recovery','test')",
            name="ck_campaigns_objective",
        ),
        sa.CheckConstraint(
            "status IN ('planned','active','completed','paused','cancelled')",
            name="ck_campaigns_status",
        ),
    )
    op.create_index("ix_campaigns_tenant", "marketing_campaigns", ["tenant_id"])
    op.create_index("ix_campaigns_app_status", "marketing_campaigns", ["app_id", "status"])

    # --- RLS ---
    op.execute("ALTER TABLE app_portfolio ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE app_portfolio FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY app_portfolio_tenant ON app_portfolio "
        f"USING (tenant_id = {TENANT_EXPR}) WITH CHECK (tenant_id = {TENANT_EXPR})"
    )

    op.execute("ALTER TABLE app_monthly_performance ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE app_monthly_performance FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY amp_tenant ON app_monthly_performance "
        f"USING (app_id IN (SELECT id FROM app_portfolio WHERE tenant_id = {TENANT_EXPR})) "
        f"WITH CHECK (app_id IN (SELECT id FROM app_portfolio WHERE tenant_id = {TENANT_EXPR}))"
    )

    op.execute("ALTER TABLE marketing_scenarios ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE marketing_scenarios FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY marketing_scenarios_tenant ON marketing_scenarios "
        f"USING (tenant_id = {TENANT_EXPR}) WITH CHECK (tenant_id = {TENANT_EXPR})"
    )

    op.execute("ALTER TABLE scenario_lines ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE scenario_lines FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY scenario_lines_tenant ON scenario_lines "
        f"USING (scenario_id IN (SELECT id FROM marketing_scenarios WHERE tenant_id = {TENANT_EXPR})) "
        f"WITH CHECK (scenario_id IN (SELECT id FROM marketing_scenarios WHERE tenant_id = {TENANT_EXPR}))"
    )

    op.execute("ALTER TABLE marketing_campaigns ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE marketing_campaigns FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY marketing_campaigns_tenant ON marketing_campaigns "
        f"USING (tenant_id = {TENANT_EXPR}) WITH CHECK (tenant_id = {TENANT_EXPR})"
    )

    # --- Seed permissions ---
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

    for tbl, policy in [
        ("marketing_campaigns", "marketing_campaigns_tenant"),
        ("scenario_lines", "scenario_lines_tenant"),
        ("marketing_scenarios", "marketing_scenarios_tenant"),
        ("app_monthly_performance", "amp_tenant"),
        ("app_portfolio", "app_portfolio_tenant"),
    ]:
        op.execute(f"DROP POLICY IF EXISTS {policy} ON {tbl}")
        op.execute(f"ALTER TABLE {tbl} DISABLE ROW LEVEL SECURITY")

    op.drop_index("ix_campaigns_app_status", table_name="marketing_campaigns")
    op.drop_index("ix_campaigns_tenant", table_name="marketing_campaigns")
    op.drop_table("marketing_campaigns")

    op.drop_index("ix_scenario_lines_scenario", table_name="scenario_lines")
    op.drop_table("scenario_lines")

    op.drop_index("ix_marketing_scenarios_tenant", table_name="marketing_scenarios")
    op.drop_table("marketing_scenarios")

    op.drop_index("ix_amp_year_month", table_name="app_monthly_performance")
    op.drop_index("ix_amp_app_year_month", table_name="app_monthly_performance")
    op.drop_table("app_monthly_performance")

    op.drop_index("ix_app_portfolio_tenant", table_name="app_portfolio")
    op.drop_table("app_portfolio")
