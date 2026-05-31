"""ai_analysis: per-tenant LLM config + conversations/messages

Revision ID: 0030_ai_analysis
Revises: 0029_forecast_formula_rows
Create Date: 2026-05-30
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy import text
from sqlalchemy.dialects.postgresql import JSONB, UUID

revision = "0030_ai_analysis"
down_revision = "0029_forecast_formula_rows"
branch_labels = None
depends_on = None

TENANT_EXPR = "NULLIF(current_setting('app.tenant_id', true), '')::uuid"

PERMISSIONS = [
    ("ai_analysis.use", "Use the AI financial assistant"),
    ("ai_analysis.configure", "Configure AI providers and settings"),
]


def upgrade() -> None:
    # ── tenant_ai_settings (one row per tenant) ───────────────────────────────
    op.create_table(
        "tenant_ai_settings",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("is_enabled", sa.Boolean, nullable=False, server_default="false"),
        sa.Column("local_only", sa.Boolean, nullable=False, server_default="false"),
        sa.Column("default_provider", sa.String(20), nullable=True),
        sa.Column("default_model", sa.String(100), nullable=True),
        sa.Column("daily_request_limit", sa.Integer, nullable=False, server_default="100"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("tenant_id", name="uq_tenant_ai_settings_tenant"),
    )

    # ── tenant_llm_configs (one row per provider per tenant) ──────────────────
    op.create_table(
        "tenant_llm_configs",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("provider", sa.String(20), nullable=False),
        sa.Column("secret_ref", sa.String, nullable=True),
        sa.Column("encrypted_payload", sa.String, nullable=True),
        sa.Column("base_url", sa.String(512), nullable=True),
        sa.Column("default_model", sa.String(100), nullable=True),
        sa.Column("is_active", sa.Boolean, nullable=False, server_default="true"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint(
            "provider IN ('anthropic','openai','gemini','deepseek','qwen','ollama')",
            name="ck_tenant_llm_configs_provider",
        ),
        sa.UniqueConstraint("tenant_id", "provider", name="uq_tenant_llm_configs_provider"),
    )

    # ── ai_conversations ──────────────────────────────────────────────────────
    op.create_table(
        "ai_conversations",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("title", sa.String(255), nullable=False, server_default="Cuộc trò chuyện mới"),
        sa.Column("provider", sa.String(20), nullable=True),
        sa.Column("model", sa.String(100), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
    )
    op.create_index("ix_ai_conversations_tenant_user", "ai_conversations", ["tenant_id", "user_id"])

    # ── ai_messages ───────────────────────────────────────────────────────────
    op.create_table(
        "ai_messages",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column(
            "conversation_id",
            UUID(as_uuid=True),
            sa.ForeignKey("ai_conversations.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("role", sa.String(16), nullable=False),
        sa.Column("content", sa.Text, nullable=True),
        sa.Column("tool_calls", JSONB, nullable=True),
        sa.Column("tool_name", sa.String(64), nullable=True),
        sa.Column("tool_args", JSONB, nullable=True),
        sa.Column("token_usage", JSONB, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint("role IN ('user','assistant','tool')", name="ck_ai_messages_role"),
    )
    op.create_index("ix_ai_messages_conversation", "ai_messages", ["tenant_id", "conversation_id"])

    # ── RLS ───────────────────────────────────────────────────────────────────
    for table in ("tenant_ai_settings", "tenant_llm_configs", "ai_conversations", "ai_messages"):
        op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
        op.execute(f"ALTER TABLE {table} FORCE ROW LEVEL SECURITY")
        op.execute(
            f"CREATE POLICY {table}_tenant ON {table} "
            f"USING (tenant_id = {TENANT_EXPR}) WITH CHECK (tenant_id = {TENANT_EXPR})"
        )

    # ── Seed permissions + grant to tenant_admin global role ──────────────────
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
    role_id = conn.scalar(
        text("SELECT id FROM roles WHERE key = 'tenant_admin' AND tenant_id IS NULL")
    )
    if role_id:
        for key, _ in PERMISSIONS:
            conn.execute(
                text(
                    "INSERT INTO role_permissions (id, tenant_id, role_id, permission_id)"
                    " SELECT uuid_generate_v4(), NULL, :role_id, p.id"
                    " FROM permissions p WHERE p.key = :perm_key"
                    " ON CONFLICT (role_id, permission_id) DO NOTHING"
                ),
                {"role_id": role_id, "perm_key": key},
            )


def downgrade() -> None:
    conn = op.get_bind()
    keys = [k for k, _ in PERMISSIONS]
    conn.execute(text("DELETE FROM permissions WHERE key = ANY(:keys)"), {"keys": keys})

    for table in ("ai_messages", "ai_conversations", "tenant_llm_configs", "tenant_ai_settings"):
        op.execute(f"DROP POLICY IF EXISTS {table}_tenant ON {table}")
        op.execute(f"ALTER TABLE {table} DISABLE ROW LEVEL SECURITY")

    op.drop_index("ix_ai_messages_conversation", table_name="ai_messages")
    op.drop_table("ai_messages")
    op.drop_index("ix_ai_conversations_tenant_user", table_name="ai_conversations")
    op.drop_table("ai_conversations")
    op.drop_table("tenant_llm_configs")
    op.drop_table("tenant_ai_settings")
