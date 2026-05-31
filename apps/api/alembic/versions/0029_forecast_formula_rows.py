"""forecast_formula_rows: add formula column + formula row type

Revision ID: 0029_forecast_formula_rows
Revises: 0028_debt_plans
Create Date: 2026-05-29
"""

import sqlalchemy as sa
from alembic import op

revision = "0029_forecast_formula_rows"
down_revision = "0028_debt_plans"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("forecast_plan_rows", sa.Column("formula", sa.Text, nullable=True))
    op.execute(
        "ALTER TABLE forecast_plan_rows DROP CONSTRAINT IF EXISTS ck_forecast_plan_rows_row_type"
    )
    op.execute(
        "ALTER TABLE forecast_plan_rows DROP CONSTRAINT IF EXISTS forecast_plan_rows_row_type_check"
    )
    op.execute(
        "ALTER TABLE forecast_plan_rows ADD CONSTRAINT ck_forecast_plan_rows_row_type "
        "CHECK (row_type IN ('data','sum','formula'))"
    )


def downgrade() -> None:
    op.execute(
        "ALTER TABLE forecast_plan_rows DROP CONSTRAINT IF EXISTS ck_forecast_plan_rows_row_type"
    )
    op.execute(
        "ALTER TABLE forecast_plan_rows ADD CONSTRAINT ck_forecast_plan_rows_row_type "
        "CHECK (row_type IN ('data','sum'))"
    )
    op.drop_column("forecast_plan_rows", "formula")
