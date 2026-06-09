from __future__ import annotations

from contextlib import contextmanager
from typing import Generator
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.datasources.models import TenantDatasource
from app.datasources.repository import DatasourceRepository
from app.datasources.sqlserver import SqlServerConnectionConfig, build_connection_string
from app.security.secrets import StoredSecret, get_secret_provider


def config_from_model(model: TenantDatasource, password: str) -> SqlServerConnectionConfig:
    """Build the pyodbc config for a datasource model.

    For ``cloudflare_tunnel`` datasources the effective TCP endpoint is the cf-access
    broker listener (``<broker_host>:<tunnel_local_port>``), not the customer's raw host —
    a ``cloudflared access tcp`` process bridges that loopback port to the tunnel hostname.
    Instance-name discovery doesn't work over a port-forwarded tunnel, so it is dropped.
    """
    if model.connection_type == "cloudflare_tunnel":
        server_host = get_settings().cf_access_broker_host
        port = model.tunnel_local_port
        instance_name = None
    else:
        server_host = model.server_host
        port = model.port
        instance_name = model.instance_name
    return SqlServerConnectionConfig(
        server_host=server_host,
        port=port,
        instance_name=instance_name,
        database_name=model.database_name,
        username=model.username,
        password=password,
        use_windows_auth=model.use_windows_auth,
        encrypt_connection=model.encrypt_connection,
        trust_server_certificate=model.trust_server_certificate,
    )


@contextmanager
def get_sqlserver_conn(db: Session, tenant_id: UUID, timeout: int = 10) -> Generator:
    """Open a pyodbc connection to the tenant's active SQL Server datasource.

    Extracted from the per-module ``_get_conn`` helpers so report dataset
    handlers can be invoked outside their own routes (e.g. by the AI tool
    registry). The connection is read-only by virtue of the customer-side
    account permissions, not a connection flag.
    """
    repo = DatasourceRepository(db)
    active = [ds for ds in repo.list_for_tenant(tenant_id) if ds.is_active]
    if not active:
        raise AppError(
            "No active datasource configured",
            status_code=502,
            code="datasource_not_configured",
        )

    ds = active[0]
    password = ""
    if not ds.use_windows_auth:
        password = get_secret_provider().reveal(
            StoredSecret(secret_ref=ds.secret_ref, encrypted_payload=ds.encrypted_payload)
        )
    config = config_from_model(ds, password)

    import pyodbc

    try:
        conn = pyodbc.connect(build_connection_string(config), timeout=timeout)
    except Exception:
        raise AppError(
            "SQL Server connection failed",
            status_code=502,
            code="datasource_connection_failed",
        ) from None

    try:
        yield conn
    finally:
        conn.close()
