"""auth lookup user rls

Revision ID: 0003_auth_lookup_user_rls
Revises: 0002_product_foundation_rls
Create Date: 2026-05-14
"""

from alembic import op

revision = "0003_auth_lookup_user_rls"
down_revision = "0002_product_foundation_rls"
branch_labels = None
depends_on = None


TENANT_EXPR = "NULLIF(current_setting('app.tenant_id', true), '')::uuid"
AUTH_LOOKUP_EXPR = "current_setting('app.auth_lookup', true) = 'true'"


def upgrade() -> None:
    op.execute("DROP POLICY IF EXISTS users_tenant_isolation ON users")
    op.execute(
        f"""
        CREATE POLICY users_select_tenant_or_auth_lookup ON users
        FOR SELECT
        USING (is_internal_admin OR tenant_id = {TENANT_EXPR} OR {AUTH_LOOKUP_EXPR})
        """
    )
    op.execute(
        f"""
        CREATE POLICY users_insert_tenant_guard ON users
        FOR INSERT
        WITH CHECK (is_internal_admin OR tenant_id = {TENANT_EXPR})
        """
    )
    op.execute(
        f"""
        CREATE POLICY users_update_tenant_guard ON users
        FOR UPDATE
        USING (is_internal_admin OR tenant_id = {TENANT_EXPR})
        WITH CHECK (is_internal_admin OR tenant_id = {TENANT_EXPR})
        """
    )
    op.execute(
        f"""
        CREATE POLICY users_delete_tenant_guard ON users
        FOR DELETE
        USING (is_internal_admin OR tenant_id = {TENANT_EXPR})
        """
    )


def downgrade() -> None:
    op.execute("DROP POLICY IF EXISTS users_delete_tenant_guard ON users")
    op.execute("DROP POLICY IF EXISTS users_update_tenant_guard ON users")
    op.execute("DROP POLICY IF EXISTS users_insert_tenant_guard ON users")
    op.execute("DROP POLICY IF EXISTS users_select_tenant_or_auth_lookup ON users")
    op.execute(
        f"""
        CREATE POLICY users_tenant_isolation ON users
        USING (is_internal_admin OR tenant_id = {TENANT_EXPR})
        WITH CHECK (is_internal_admin OR tenant_id = {TENANT_EXPR})
        """
    )
