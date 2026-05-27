"""forecast_plan_rows: add flow_type to sum rows

Revision ID: 0013_forecast_sumrow_flow_type
Revises: 0012_forecast_rows_no_range
Create Date: 2026-05-20
"""

import sqlalchemy as sa
from alembic import op

revision = "0013_forecast_sumrow_flow_type"
down_revision = "0012_forecast_rows_no_range"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "forecast_plan_rows",
        sa.Column("flow_type", sa.String(10), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("forecast_plan_rows", "flow_type")
