from __future__ import annotations

from contextlib import contextmanager
from typing import Generator
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.datasources.repository import DatasourceRepository
from app.datasources.sqlserver import SqlServerConnectionConfig, build_connection_string
from app.security.secrets import StoredSecret, get_secret_provider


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
    config = SqlServerConnectionConfig(
        server_host=ds.server_host,
        port=ds.port,
        instance_name=ds.instance_name,
        database_name=ds.database_name,
        username=ds.username,
        password=password,
        use_windows_auth=ds.use_windows_auth,
        encrypt_connection=ds.encrypt_connection,
        trust_server_certificate=ds.trust_server_certificate,
    )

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
