"""forecast plan rows: remove date range — rows are tenant-scoped, range is a view filter on amounts

Revision ID: 0012_forecast_rows_no_range
Revises: 0011_forecast_date_range
Create Date: 2026-05-20
"""

import sqlalchemy as sa
from alembic import op

revision = "0012_forecast_rows_no_range"
down_revision = "0011_forecast_date_range"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_index("ix_forecast_plan_rows_tenant_range", table_name="forecast_plan_rows")
    op.drop_column("forecast_plan_rows", "start_year")
    op.drop_column("forecast_plan_rows", "start_month")
    op.drop_column("forecast_plan_rows", "end_year")
    op.drop_column("forecast_plan_rows", "end_month")
    op.create_index("ix_forecast_plan_rows_tenant", "forecast_plan_rows", ["tenant_id"])


def downgrade() -> None:
    op.drop_index("ix_forecast_plan_rows_tenant", table_name="forecast_plan_rows")
    op.add_column("forecast_plan_rows", sa.Column("start_year", sa.Integer, nullable=True))
    op.add_column("forecast_plan_rows", sa.Column("start_month", sa.Integer, nullable=False, server_default="1"))
    op.add_column("forecast_plan_rows", sa.Column("end_year", sa.Integer, nullable=True))
    op.add_column("forecast_plan_rows", sa.Column("end_month", sa.Integer, nullable=False, server_default="12"))
    op.execute("ALTER TABLE forecast_plan_rows DISABLE ROW LEVEL SECURITY")
    op.execute("UPDATE forecast_plan_rows SET start_year = 2025, end_year = 2025")
    op.execute("ALTER TABLE forecast_plan_rows ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE forecast_plan_rows FORCE ROW LEVEL SECURITY")
    op.alter_column("forecast_plan_rows", "start_year", nullable=False)
    op.alter_column("forecast_plan_rows", "end_year", nullable=False)
    op.create_index(
        "ix_forecast_plan_rows_tenant_range",
        "forecast_plan_rows",
        ["tenant_id", "start_year", "start_month", "end_year", "end_month"],
    )
