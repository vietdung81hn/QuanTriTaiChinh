"""seed report builder permissions

Revision ID: 0036_report_builder_permissions
Revises: 0035_forecast_custom_row_type
Create Date: 2026-06-01
"""

from alembic import op
from sqlalchemy import text

revision = "0036_report_builder_permissions"
down_revision = "0035_forecast_custom_row_type"
branch_labels = None
depends_on = None

PERMISSIONS = [
    ("report_builder.view", "List/run report templates and read dataset handlers"),
    ("report_builder.edit", "Create/update/delete report templates and save grid cells"),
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
