"""marketing_campaigns: add OC (original currency) budget/spend/revenue columns

Revision ID: 0023_campaign_oc_columns
Revises: 0022_mkt_oc_columns
Create Date: 2026-05-25

Mirrors the dual-currency pattern added in 0022 for app_monthly_performance.
"""

import sqlalchemy as sa
from alembic import op

revision = "0023_campaign_oc_columns"
down_revision = "0022_mkt_oc_columns"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("marketing_campaigns", sa.Column("budget_plan_oc", sa.Numeric(18, 2), nullable=True))
    op.add_column("marketing_campaigns", sa.Column("spend_actual_oc", sa.Numeric(18, 2), nullable=True))
    op.add_column("marketing_campaigns", sa.Column("revenue_target_oc", sa.Numeric(18, 2), nullable=True))


def downgrade() -> None:
    op.drop_column("marketing_campaigns", "revenue_target_oc")
    op.drop_column("marketing_campaigns", "spend_actual_oc")
    op.drop_column("marketing_campaigns", "budget_plan_oc")
