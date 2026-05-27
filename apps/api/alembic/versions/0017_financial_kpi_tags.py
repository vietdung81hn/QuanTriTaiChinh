"""financial_plan_rows: add kpi_tag and cost_type columns

Revision ID: 0017_financial_kpi_tags
Revises: 0016_row_format
Create Date: 2026-05-21
"""

import sqlalchemy as sa
from alembic import op

revision = "0017_financial_kpi_tags"
down_revision = "0016_row_format"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "financial_plan_rows",
        sa.Column("kpi_tag", sa.String(20), nullable=True),
    )
    op.add_column(
        "financial_plan_rows",
        sa.Column("cost_type", sa.String(10), nullable=True),
    )
    op.create_check_constraint(
        "ck_financial_plan_rows_kpi_tag",
        "financial_plan_rows",
        "kpi_tag IN ('revenue','cogs','gross_profit','opex','ebt','net_profit')",
    )
    op.create_check_constraint(
        "ck_financial_plan_rows_cost_type",
        "financial_plan_rows",
        "cost_type IN ('fixed','variable')",
    )


def downgrade() -> None:
    op.drop_constraint("ck_financial_plan_rows_cost_type", "financial_plan_rows", type_="check")
    op.drop_constraint("ck_financial_plan_rows_kpi_tag", "financial_plan_rows", type_="check")
    op.drop_column("financial_plan_rows", "cost_type")
    op.drop_column("financial_plan_rows", "kpi_tag")
