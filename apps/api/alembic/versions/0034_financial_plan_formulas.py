"""add plan_formulas to financial_plan_rows

Revision ID: 0034_financial_plan_formulas
Revises: 0033_forecast_amount_formula
Create Date: 2026-06-01
"""
from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0034_financial_plan_formulas"
down_revision = "0033_forecast_amount_formula"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "financial_plan_rows",
        sa.Column("plan_formulas", postgresql.JSONB, nullable=True),
    )


def downgrade() -> None:
    op.drop_column("financial_plan_rows", "plan_formulas")
