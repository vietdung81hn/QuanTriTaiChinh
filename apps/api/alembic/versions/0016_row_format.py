"""financial plan rows: add row_format JSONB column

Revision ID: 0016_row_format
Revises: 0015_financial_scenarios
Create Date: 2026-05-21
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0016_row_format"
down_revision = "0015_financial_scenarios"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "financial_plan_rows",
        sa.Column("row_format", JSONB(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("financial_plan_rows", "row_format")
