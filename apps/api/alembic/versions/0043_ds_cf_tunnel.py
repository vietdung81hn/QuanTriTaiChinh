"""datasource cloudflare tunnel: connection_type + tunnel mapping columns

Revision ID: 0043_datasource_cloudflare_tunnel
Revises: 0042_fs_ratio_inputs
Create Date: 2026-06-09

For tenants reachable only through a Cloudflare Tunnel, the platform host runs a
`cloudflared access tcp` listener per datasource and connects to a loopback/broker
port instead of the raw SQL host. These columns store that per-datasource mapping so
the cf-access broker can be regenerated from the database (see app/devtools/cf_access_broker.py).
"""

import sqlalchemy as sa
from alembic import op

revision = "0043_ds_cf_tunnel"
down_revision = "0042_fs_ratio_inputs"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "tenant_datasources",
        sa.Column("connection_type", sa.Text, nullable=False, server_default="direct"),
    )
    op.add_column("tenant_datasources", sa.Column("tunnel_hostname", sa.Text, nullable=True))
    op.add_column("tenant_datasources", sa.Column("tunnel_local_port", sa.Integer, nullable=True))
    op.add_column("tenant_datasources", sa.Column("tunnel_access_client_id", sa.Text, nullable=True))
    op.add_column("tenant_datasources", sa.Column("tunnel_token_encrypted", sa.Text, nullable=True))

    op.create_check_constraint(
        "ck_tenant_datasources_connection_type",
        "tenant_datasources",
        "connection_type IN ('direct', 'cloudflare_tunnel')",
    )
    # Loopback/broker port must be unique platform-wide, but only for tunnel datasources.
    op.create_index(
        "uq_tenant_datasources_tunnel_local_port",
        "tenant_datasources",
        ["tunnel_local_port"],
        unique=True,
        postgresql_where=sa.text("connection_type = 'cloudflare_tunnel'"),
    )
    # Sequence allocates ports without a cross-tenant read (RLS-safe).
    op.execute("CREATE SEQUENCE IF NOT EXISTS tunnel_local_port_seq START 14330")


def downgrade() -> None:
    op.execute("DROP SEQUENCE IF EXISTS tunnel_local_port_seq")
    op.drop_index("uq_tenant_datasources_tunnel_local_port", table_name="tenant_datasources")
    op.drop_constraint("ck_tenant_datasources_connection_type", "tenant_datasources", type_="check")
    op.drop_column("tenant_datasources", "tunnel_token_encrypted")
    op.drop_column("tenant_datasources", "tunnel_access_client_id")
    op.drop_column("tenant_datasources", "tunnel_local_port")
    op.drop_column("tenant_datasources", "tunnel_hostname")
    op.drop_column("tenant_datasources", "connection_type")
