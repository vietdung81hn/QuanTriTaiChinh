"""operational error logs for the admin console

Revision ID: 0045_error_logs
Revises: 0044_admin_console_rls
Create Date: 2026-06-10

Captures detected runtime errors (unhandled 500s + operational failures) so internal
admins can analyse and plan remediation from `/quan-tri`. The table holds cross-tenant
operational data by nature and is written from *any* request context (including
unauthenticated ones) via an independent session — so, like `tenants`, it has NO RLS.
Read access is gated solely at the API layer by `require_internal_admin`. Secrets are
redacted before insert; tenant_id/actor_user_id are plain UUIDs (no FK) so the writer
is never blocked by RLS on referenced tables.
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB, UUID

revision = "0045_error_logs"
down_revision = "0044_admin_console_rls"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "error_logs",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("level", sa.String(20), nullable=False),
        sa.Column("source", sa.String(50), nullable=False),
        sa.Column("error_type", sa.String(200)),
        sa.Column("message", sa.Text, nullable=False),
        sa.Column("path", sa.String(300)),
        sa.Column("status_code", sa.Integer),
        sa.Column("tenant_id", UUID(as_uuid=True)),
        sa.Column("actor_user_id", UUID(as_uuid=True)),
        sa.Column("traceback", sa.Text),
        sa.Column("context", JSONB, nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("request_id", sa.String(64)),
        sa.Column("resolved", sa.Boolean, nullable=False, server_default=sa.text("false")),
        sa.Column("resolved_at", sa.DateTime(timezone=True)),
        sa.Column("resolved_by", UUID(as_uuid=True)),
        sa.Column("resolution_note", sa.Text),
    )
    op.create_index("ix_error_logs_created_at", "error_logs", ["created_at"])
    op.create_index("ix_error_logs_resolved", "error_logs", ["resolved"])
    op.create_index("ix_error_logs_level", "error_logs", ["level"])


def downgrade() -> None:
    op.drop_index("ix_error_logs_level", table_name="error_logs")
    op.drop_index("ix_error_logs_resolved", table_name="error_logs")
    op.drop_index("ix_error_logs_created_at", table_name="error_logs")
    op.drop_table("error_logs")
