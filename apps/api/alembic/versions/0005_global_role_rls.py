"""global role rls

Revision ID: 0005_global_role_rls
Revises: 0004_auth_lookup_session_mfa_rls
Create Date: 2026-05-14
"""

from alembic import op

revision = "0005_global_role_rls"
down_revision = "0004_auth_lookup_session_mfa_rls"
branch_labels = None
depends_on = None


TENANT_EXPR = "NULLIF(current_setting('app.tenant_id', true), '')::uuid"


def upgrade() -> None:
    op.execute("DROP POLICY IF EXISTS roles_tenant_isolation ON roles")
    op.execute(
        f"""
        CREATE POLICY roles_tenant_isolation ON roles
        USING (tenant_id IS NULL OR tenant_id = {TENANT_EXPR})
        WITH CHECK (tenant_id IS NULL OR tenant_id = {TENANT_EXPR})
        """
    )


def downgrade() -> None:
    op.execute("DROP POLICY IF EXISTS roles_tenant_isolation ON roles")
    op.execute(
        f"""
        CREATE POLICY roles_tenant_isolation ON roles
        USING (tenant_id = {TENANT_EXPR})
        WITH CHECK (tenant_id = {TENANT_EXPR})
        """
    )
