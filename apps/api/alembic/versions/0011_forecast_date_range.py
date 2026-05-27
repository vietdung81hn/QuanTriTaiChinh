"""forecast plan: replace year with start/end date range

Revision ID: 0011_forecast_date_range
Revises: 0010_forecast_plan
Create Date: 2026-05-20
"""

import sqlalchemy as sa
from alembic import op

revision = "0011_forecast_date_range"
down_revision = "0010_forecast_plan"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # ── forecast_plan_rows: replace year with start/end range ──
    op.add_column("forecast_plan_rows", sa.Column("start_year", sa.Integer, nullable=True))
    op.add_column("forecast_plan_rows", sa.Column("start_month", sa.Integer, nullable=False, server_default="1"))
    op.add_column("forecast_plan_rows", sa.Column("end_year", sa.Integer, nullable=True))
    op.add_column("forecast_plan_rows", sa.Column("end_month", sa.Integer, nullable=False, server_default="12"))

    # RLS is enabled+forced on this table; disable temporarily so the data migration
    # UPDATE can see all rows (no app.tenant_id set during alembic runs).
    op.execute("ALTER TABLE forecast_plan_rows DISABLE ROW LEVEL SECURITY")
    op.execute("UPDATE forecast_plan_rows SET start_year = year, end_year = year")
    op.execute("ALTER TABLE forecast_plan_rows ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE forecast_plan_rows FORCE ROW LEVEL SECURITY")

    op.alter_column("forecast_plan_rows", "start_year", nullable=False)
    op.alter_column("forecast_plan_rows", "end_year", nullable=False)

    op.drop_constraint("uq_forecast_plan_rows_order", "forecast_plan_rows", type_="unique")
    op.drop_index("ix_forecast_plan_rows_tenant_year", table_name="forecast_plan_rows")
    op.drop_column("forecast_plan_rows", "year")

    op.create_index(
        "ix_forecast_plan_rows_tenant_range",
        "forecast_plan_rows",
        ["tenant_id", "start_year", "start_month", "end_year", "end_month"],
    )

    # ── forecast_plan_amounts: add year column ─────────────────
    op.add_column("forecast_plan_amounts", sa.Column("year", sa.Integer, nullable=True))
    op.execute("ALTER TABLE forecast_plan_amounts DISABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE forecast_plan_rows DISABLE ROW LEVEL SECURITY")
    op.execute(
        "UPDATE forecast_plan_amounts a "
        "SET year = (SELECT start_year FROM forecast_plan_rows r WHERE r.id = a.row_id)"
    )
    op.execute("ALTER TABLE forecast_plan_amounts ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE forecast_plan_amounts FORCE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE forecast_plan_rows ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE forecast_plan_rows FORCE ROW LEVEL SECURITY")
    op.alter_column("forecast_plan_amounts", "year", nullable=False)

    op.drop_constraint("uq_forecast_plan_amounts", "forecast_plan_amounts", type_="unique")
    op.drop_constraint("ck_forecast_plan_amounts_month", "forecast_plan_amounts", type_="check")
    op.create_unique_constraint("uq_forecast_plan_amounts", "forecast_plan_amounts", ["row_id", "year", "month"])
    op.create_check_constraint("ck_forecast_plan_amounts_month", "forecast_plan_amounts", "month BETWEEN 1 AND 12")


def downgrade() -> None:
    op.drop_constraint("ck_forecast_plan_amounts_month", "forecast_plan_amounts", type_="check")
    op.drop_constraint("uq_forecast_plan_amounts", "forecast_plan_amounts", type_="unique")
    op.create_unique_constraint("uq_forecast_plan_amounts", "forecast_plan_amounts", ["row_id", "month"])
    op.create_check_constraint("ck_forecast_plan_amounts_month", "forecast_plan_amounts", "month BETWEEN 1 AND 12")
    op.drop_column("forecast_plan_amounts", "year")

    op.drop_index("ix_forecast_plan_rows_tenant_range", table_name="forecast_plan_rows")
    op.add_column("forecast_plan_rows", sa.Column("year", sa.Integer, nullable=True))
    op.execute("UPDATE forecast_plan_rows SET year = start_year")
    op.alter_column("forecast_plan_rows", "year", nullable=False)
    op.create_index("ix_forecast_plan_rows_tenant_year", "forecast_plan_rows", ["tenant_id", "year"])
    op.create_unique_constraint(
        "uq_forecast_plan_rows_order", "forecast_plan_rows", ["tenant_id", "year", "sort_order"]
    )
    op.drop_column("forecast_plan_rows", "end_month")
    op.drop_column("forecast_plan_rows", "end_year")
    op.drop_column("forecast_plan_rows", "start_month")
    op.drop_column("forecast_plan_rows", "start_year")
