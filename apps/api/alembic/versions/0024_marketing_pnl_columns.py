"""app_monthly_performance: add P&L decomposition columns (Apple fee, tax, opex)

Revision ID: 0024_mkt_pnl_columns
Revises: 0023_campaign_oc_columns
Create Date: 2026-05-26

Adds per-record fee/tax percentages and an operating cost column so the marketing
performance entry can compute Gross Profit and Net Profit per the Marketting.xlsx
Sheet4 model:

    apple_fee_amount = revenue_actual * apple_fee_pct
    tax_amount       = revenue_actual * tax_pct
    gross_profit     = revenue_actual - spend_actual
    net_profit       = gross_profit - apple_fee_amount - tax_amount - cost_operate

apple_fee_pct / tax_pct are nullable (NULL = not applicable, e.g. Android-only
apps have no Apple fee). cost_operate defaults to 0 to keep existing rows valid.
"""

import sqlalchemy as sa
from alembic import op

revision = "0024_mkt_pnl_columns"
down_revision = "0023_campaign_oc_columns"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "app_monthly_performance",
        sa.Column("apple_fee_pct", sa.Numeric(5, 4), nullable=True),
    )
    op.add_column(
        "app_monthly_performance",
        sa.Column("tax_pct", sa.Numeric(5, 4), nullable=True),
    )
    op.add_column(
        "app_monthly_performance",
        sa.Column("cost_operate", sa.Numeric(18, 2), nullable=False, server_default="0"),
    )
    op.add_column(
        "app_monthly_performance",
        sa.Column("cost_operate_oc", sa.Numeric(18, 2), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("app_monthly_performance", "cost_operate_oc")
    op.drop_column("app_monthly_performance", "cost_operate")
    op.drop_column("app_monthly_performance", "tax_pct")
    op.drop_column("app_monthly_performance", "apple_fee_pct")
