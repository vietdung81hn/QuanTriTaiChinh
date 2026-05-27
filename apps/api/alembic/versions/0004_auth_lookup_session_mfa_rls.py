"""auth lookup session and mfa rls

Revision ID: 0004_auth_lookup_session_mfa_rls
Revises: 0003_auth_lookup_user_rls
Create Date: 2026-05-14
"""

from alembic import op

revision = "0004_auth_lookup_session_mfa_rls"
down_revision = "0003_auth_lookup_user_rls"
branch_labels = None
depends_on = None


AUTH_LOOKUP_EXPR = "current_setting('app.auth_lookup', true) = 'true'"


def upgrade() -> None:
    op.execute(
        f"""
        CREATE POLICY refresh_tokens_auth_lookup_select ON refresh_tokens
        FOR SELECT
        USING ({AUTH_LOOKUP_EXPR})
        """
    )
    op.execute(
        f"""
        CREATE POLICY mfa_challenges_auth_lookup_select ON mfa_challenges
        FOR SELECT
        USING ({AUTH_LOOKUP_EXPR})
        """
    )


def downgrade() -> None:
    op.execute("DROP POLICY IF EXISTS mfa_challenges_auth_lookup_select ON mfa_challenges")
    op.execute("DROP POLICY IF EXISTS refresh_tokens_auth_lookup_select ON refresh_tokens")
