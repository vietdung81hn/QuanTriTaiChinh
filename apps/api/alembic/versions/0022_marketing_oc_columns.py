"""app_monthly_performance: add OC (original currency) plan/actual columns

Revision ID: 0022_mkt_oc_columns
Revises: 0021_rename_inventory_item_code
Create Date: 2026-05-25

Adds nullable OC variants of revenue/spend plan & actual so the marketing
performance entry can store separate values per currency (VND vs nguyên tệ).
NULL means "no OC value entered yet"; legacy rows remain VND-only.
"""

import sqlalchemy as sa
from alembic import op

revision = "0022_mkt_oc_columns"
down_revision = "0021_rename_inventory_item_code"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("app_monthly_performance", sa.Column("revenue_plan_oc", sa.Numeric(18, 2), nullable=True))
    op.add_column("app_monthly_performance", sa.Column("revenue_actual_oc", sa.Numeric(18, 2), nullable=True))
    op.add_column("app_monthly_performance", sa.Column("spend_plan_oc", sa.Numeric(18, 2), nullable=True))
    op.add_column("app_monthly_performance", sa.Column("spend_actual_oc", sa.Numeric(18, 2), nullable=True))


def downgrade() -> None:
    op.drop_column("app_monthly_performance", "spend_actual_oc")
    op.drop_column("app_monthly_performance", "spend_plan_oc")
    op.drop_column("app_monthly_performance", "revenue_actual_oc")
    op.drop_column("app_monthly_performance", "revenue_plan_oc")
