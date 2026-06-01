"""forecast_custom_row_type: add 'custom' to row_type constraint

Revision ID: 0035_forecast_custom_row_type
Revises: 0034_financial_plan_formulas
Create Date: 2026-06-01
"""

from alembic import op

revision = "0035_forecast_custom_row_type"
down_revision = "0034_financial_plan_formulas"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        "ALTER TABLE forecast_plan_rows DROP CONSTRAINT IF EXISTS ck_forecast_plan_rows_row_type"
    )
    op.execute(
        "ALTER TABLE forecast_plan_rows ADD CONSTRAINT ck_forecast_plan_rows_row_type "
        "CHECK (row_type IN ('data','sum','formula','custom'))"
    )


def downgrade() -> None:
    op.execute(
        "ALTER TABLE forecast_plan_rows DROP CONSTRAINT IF EXISTS ck_forecast_plan_rows_row_type"
    )
    op.execute(
        "ALTER TABLE forecast_plan_rows ADD CONSTRAINT ck_forecast_plan_rows_row_type "
        "CHECK (row_type IN ('data','sum','formula'))"
    )
