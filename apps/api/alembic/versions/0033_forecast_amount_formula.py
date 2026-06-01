"""forecast_amount_formula: per-cell Excel formula on planned amounts

Revision ID: 0033_forecast_amount_formula
Revises: 0032_i18n_permissions_roles_vi
Create Date: 2026-06-01
"""

import sqlalchemy as sa
from alembic import op

revision = "0033_forecast_amount_formula"
down_revision = "0032_i18n_permissions_roles_vi"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # An Excel-style formula (e.g. "=A1-A2") stored per planned-amount cell.
    # When set, planned_amount holds the last client-computed value (a cache so
    # other consumers still read a number); the client recomputes from `formula`.
    op.add_column("forecast_plan_amounts", sa.Column("formula", sa.Text, nullable=True))


def downgrade() -> None:
    op.drop_column("forecast_plan_amounts", "formula")
