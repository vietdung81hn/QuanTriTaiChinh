"""app_portfolio: add account_object_code for SQL Server AccountObject mapping

Revision ID: 0020_mkt_account_obj_code
Revises: 0019_marketing_analytics_tables
Create Date: 2026-05-23
"""

import sqlalchemy as sa
from alembic import op

revision = "0020_mkt_account_obj_code"
down_revision = "0019_marketing_analytics_tables"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "app_portfolio",
        sa.Column("account_object_code", sa.String(25), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("app_portfolio", "account_object_code")
