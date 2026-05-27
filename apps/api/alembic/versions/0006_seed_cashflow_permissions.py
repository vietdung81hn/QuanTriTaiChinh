"""seed cashflow permissions

Revision ID: 0006_seed_cashflow_permissions
Revises: 0005_global_role_rls
Create Date: 2026-05-15
"""

from alembic import op
from sqlalchemy import text

revision = "0006_seed_cashflow_permissions"
down_revision = "0005_global_role_rls"
branch_labels = None
depends_on = None

PERMISSIONS = [
    ("cashflow.view", "View cashflow dashboard"),
    ("cashflow.detail.view", "View cashflow transaction details"),
    ("fund_balance.view", "View fund balances"),
    ("admin.users.manage", "Manage tenant users"),
    ("admin.datasource.manage", "Manage tenant datasource metadata"),
    ("admin.reports.manage", "Manage report templates and permissions"),
]


def upgrade() -> None:
    conn = op.get_bind()
    for key, description in PERMISSIONS:
        conn.execute(
            text(
                "INSERT INTO permissions (id, key, description)"
                " VALUES (uuid_generate_v4(), :key, :description)"
                " ON CONFLICT (key) DO NOTHING"
            ),
            {"key": key, "description": description},
        )


def downgrade() -> None:
    conn = op.get_bind()
    keys = [k for k, _ in PERMISSIONS]
    conn.execute(
        text("DELETE FROM permissions WHERE key = ANY(:keys)"),
        {"keys": keys},
    )
