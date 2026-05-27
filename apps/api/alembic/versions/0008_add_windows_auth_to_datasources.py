"""add use_windows_auth to tenant_datasources

Revision ID: 0008_add_windows_auth_to_datasources
Revises: 0007_seed_tenant_admin_role
Create Date: 2026-05-15
"""

import sqlalchemy as sa
from alembic import op

revision = "0008_ds_windows_auth"
down_revision = "0007_seed_tenant_admin_role"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "tenant_datasources",
        sa.Column("use_windows_auth", sa.Boolean(), nullable=False, server_default="false"),
    )


def downgrade() -> None:
    op.drop_column("tenant_datasources", "use_windows_auth")
