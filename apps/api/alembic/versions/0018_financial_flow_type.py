"""financial_plan_rows: rename kpi_tag to flow_type (thu/chi)

Revision ID: 0018_financial_flow_type
Revises: 0017_financial_kpi_tags
Create Date: 2026-05-21
"""

import sqlalchemy as sa
from alembic import op

revision = "0018_financial_flow_type"
down_revision = "0017_financial_kpi_tags"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column("financial_plan_rows", "kpi_tag", new_column_name="flow_type")
    op.drop_constraint("ck_financial_plan_rows_kpi_tag", "financial_plan_rows", type_="check")
    op.create_check_constraint(
        "ck_financial_plan_rows_flow_type",
        "financial_plan_rows",
        "flow_type IN ('thu', 'chi')",
    )


def downgrade() -> None:
    op.drop_constraint("ck_financial_plan_rows_flow_type", "financial_plan_rows", type_="check")
    op.create_check_constraint(
        "ck_financial_plan_rows_kpi_tag",
        "financial_plan_rows",
        "kpi_tag IN ('revenue','cogs','gross_profit','opex','ebt','net_profit')",
    )
    op.alter_column("financial_plan_rows", "flow_type", new_column_name="kpi_tag")
