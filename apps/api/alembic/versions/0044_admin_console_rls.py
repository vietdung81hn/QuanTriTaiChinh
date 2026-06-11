"""internal admin SELECT-only RLS for admin console (audit, sessions, datasources)

Revision ID: 0044_admin_console_rls
Revises: 0043_ds_cf_tunnel
Create Date: 2026-06-10

The internal-admin system console (`/quan-tri`) needs cross-tenant READ access to
audit logs, active sessions and datasource health. The existing tenant-isolation
policies (migration 0002) only expose rows for the currently selected tenant
(`tenant_id IS NULL OR tenant_id = app.tenant_id`), so an internal admin could not
build a system-wide view.

These additive, SELECT-only policies grant internal admins read visibility across
tenants — consistent with how the `users` table already exposes all rows to internal
admins. Mutations (UPDATE/DELETE) stay governed by the tenant-isolation policy, so
write isolation is unchanged: revoking a session still requires setting the row's
tenant context first.
"""

from alembic import op

revision = "0044_admin_console_rls"
down_revision = "0043_ds_cf_tunnel"
branch_labels = None
depends_on = None


INTERNAL_ADMIN_EXPR = "current_setting('app.is_internal_admin', true) = 'true'"
_TABLES = ("audit_logs", "refresh_tokens", "tenant_datasources")


def upgrade() -> None:
    for table in _TABLES:
        op.execute(
            f"CREATE POLICY {table}_internal_admin_select ON {table} "
            f"FOR SELECT USING ({INTERNAL_ADMIN_EXPR})"
        )


def downgrade() -> None:
    for table in _TABLES:
        op.execute(f"DROP POLICY IF EXISTS {table}_internal_admin_select ON {table}")
