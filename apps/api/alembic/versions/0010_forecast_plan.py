"""forecast plan flexible tables

Revision ID: 0010_forecast_plan
Revises: 0009_report_supplemental_data
Create Date: 2026-05-19
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import ARRAY, UUID

revision = "0010_forecast_plan"
down_revision = "0009_report_supplemental_data"
branch_labels = None
depends_on = None

TENANT_EXPR = "NULLIF(current_setting('app.tenant_id', true), '')::uuid"


def upgrade() -> None:
    op.create_table(
        "forecast_plan_rows",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("year", sa.Integer, nullable=False),
        sa.Column("sort_order", sa.Integer, nullable=False),
        sa.Column("row_type", sa.String(10), nullable=False),
        # data rows
        sa.Column("list_item_id", sa.String(50), nullable=True),
        sa.Column("list_item_name", sa.String(200), nullable=True),
        # sum rows
        sa.Column("label", sa.String(200), nullable=True),
        sa.Column("use_range", sa.Boolean, nullable=False, server_default="true"),
        sa.Column("excluded_row_ids", ARRAY(UUID(as_uuid=True)), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint("row_type IN ('data', 'sum')", name="ck_forecast_plan_rows_row_type"),
        sa.UniqueConstraint("tenant_id", "year", "sort_order", name="uq_forecast_plan_rows_order"),
    )
    op.create_index("ix_forecast_plan_rows_tenant_year", "forecast_plan_rows", ["tenant_id", "year"])

    op.create_table(
        "forecast_plan_amounts",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("row_id", UUID(as_uuid=True), sa.ForeignKey("forecast_plan_rows.id", ondelete="CASCADE"), nullable=False),
        sa.Column("month", sa.Integer, nullable=False),
        sa.Column("planned_amount", sa.Numeric(18, 2), nullable=False, server_default="0"),
        sa.CheckConstraint("month BETWEEN 1 AND 12", name="ck_forecast_plan_amounts_month"),
        sa.UniqueConstraint("row_id", "month", name="uq_forecast_plan_amounts"),
    )
    op.create_index("ix_forecast_plan_amounts_row", "forecast_plan_amounts", ["row_id"])

    op.execute("ALTER TABLE forecast_plan_rows ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE forecast_plan_rows FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY forecast_plan_rows_tenant ON forecast_plan_rows "
        f"USING (tenant_id = {TENANT_EXPR}) WITH CHECK (tenant_id = {TENANT_EXPR})"
    )

    op.execute("ALTER TABLE forecast_plan_amounts ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE forecast_plan_amounts FORCE ROW LEVEL SECURITY")
    op.execute(
        "CREATE POLICY forecast_plan_amounts_tenant ON forecast_plan_amounts "
        f"USING (row_id IN (SELECT id FROM forecast_plan_rows WHERE tenant_id = {TENANT_EXPR})) "
        f"WITH CHECK (row_id IN (SELECT id FROM forecast_plan_rows WHERE tenant_id = {TENANT_EXPR}))"
    )


def downgrade() -> None:
    op.execute("DROP POLICY IF EXISTS forecast_plan_amounts_tenant ON forecast_plan_amounts")
    op.execute("ALTER TABLE forecast_plan_amounts DISABLE ROW LEVEL SECURITY")
    op.execute("DROP POLICY IF EXISTS forecast_plan_rows_tenant ON forecast_plan_rows")
    op.execute("ALTER TABLE forecast_plan_rows DISABLE ROW LEVEL SECURITY")
    op.drop_index("ix_forecast_plan_amounts_row", table_name="forecast_plan_amounts")
    op.drop_table("forecast_plan_amounts")
    op.drop_index("ix_forecast_plan_rows_tenant_year", table_name="forecast_plan_rows")
    op.drop_table("forecast_plan_rows")
