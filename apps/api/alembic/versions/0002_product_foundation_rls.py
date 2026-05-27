"""product foundation rls policies

Revision ID: 0002_product_foundation_rls
Revises: 0001_product_foundation_schema
Create Date: 2026-05-14
"""

from alembic import op

revision = "0002_product_foundation_rls"
down_revision = "0001_product_foundation_schema"
branch_labels = None
depends_on = None


TENANT_EXPR = "NULLIF(current_setting('app.tenant_id', true), '')::uuid"


def _tenant_policy(table: str, expression: str | None = None) -> None:
    using = expression or f"tenant_id = {TENANT_EXPR}"
    op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
    op.execute(f"ALTER TABLE {table} FORCE ROW LEVEL SECURITY")
    op.execute(f"CREATE POLICY {table}_tenant_isolation ON {table} USING ({using}) WITH CHECK ({using})")


def upgrade() -> None:
    _tenant_policy("users", f"is_internal_admin OR tenant_id = {TENANT_EXPR}")
    _tenant_policy("roles")
    _tenant_policy("role_permissions", f"tenant_id IS NULL OR tenant_id = {TENANT_EXPR}")
    _tenant_policy("user_roles")
    _tenant_policy("tenant_datasources")
    _tenant_policy("datasets", f"scope = 'global' OR tenant_id = {TENANT_EXPR}")
    _tenant_policy("report_templates", f"scope = 'global' OR tenant_id = {TENANT_EXPR}")
    _tenant_policy("report_permissions")
    _tenant_policy("audit_logs", f"tenant_id IS NULL OR tenant_id = {TENANT_EXPR}")
    _tenant_policy("refresh_tokens", f"tenant_id IS NULL OR tenant_id = {TENANT_EXPR}")
    _tenant_policy("mfa_challenges", f"tenant_id IS NULL OR tenant_id = {TENANT_EXPR}")


def downgrade() -> None:
    for table in [
        "mfa_challenges",
        "refresh_tokens",
        "audit_logs",
        "report_permissions",
        "report_templates",
        "datasets",
        "tenant_datasources",
        "user_roles",
        "role_permissions",
        "roles",
        "users",
    ]:
        op.execute(f"DROP POLICY IF EXISTS {table}_tenant_isolation ON {table}")
        op.execute(f"ALTER TABLE {table} DISABLE ROW LEVEL SECURITY")

