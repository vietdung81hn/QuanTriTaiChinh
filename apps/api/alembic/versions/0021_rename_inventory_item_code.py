"""app_portfolio: rename account_object_code -> inventory_item_code

Revision ID: 0021_rename_inventory_item_code
Revises: 0020_mkt_account_obj_code
Create Date: 2026-05-23
"""

from alembic import op

revision = "0021_rename_inventory_item_code"
down_revision = "0020_mkt_account_obj_code"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column("app_portfolio", "account_object_code",
                    new_column_name="inventory_item_code")


def downgrade() -> None:
    op.alter_column("app_portfolio", "inventory_item_code",
                    new_column_name="account_object_code")
