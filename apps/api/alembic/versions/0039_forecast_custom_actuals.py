"""forecast_custom_actuals: per-cell manual TT (actual) value + formula for custom rows

Revision ID: 0039_forecast_custom_actuals
Revises: 0038_report_builder_rbac_wiring
Create Date: 2026-06-02
"""

import sqlalchemy as sa
from alembic import op

revision = "0039_forecast_custom_actuals"
down_revision = "0038_report_builder_rbac_wiring"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Custom rows have no SQL Server actuals, so their TT (thực tế) column is entered
    # by hand. `actual_amount` holds the manual/last-computed value; when `actual_formula`
    # ("=A1-A2") is set, the client recomputes from it and caches the value here.
    op.add_column("forecast_plan_amounts", sa.Column("actual_amount", sa.Numeric(18, 2), nullable=True))
    op.add_column("forecast_plan_amounts", sa.Column("actual_formula", sa.Text, nullable=True))


def downgrade() -> None:
    op.drop_column("forecast_plan_amounts", "actual_formula")
    op.drop_column("forecast_plan_amounts", "actual_amount")
