from __future__ import annotations

import re
from dataclasses import dataclass

from app.core.errors import AppError


@dataclass(frozen=True)
class SqlServerConnectionConfig:
    server_host: str
    port: int | None
    instance_name: str | None
    database_name: str
    username: str
    password: str
    encrypt_connection: bool
    trust_server_certificate: bool
    use_windows_auth: bool = False


_ODBC_DRIVER_PREFERENCE = [
    "ODBC Driver 18 for SQL Server",
    "ODBC Driver 17 for SQL Server",
    "ODBC Driver 13 for SQL Server",
]


def _best_odbc_driver() -> str:
    import pyodbc
    available = set(pyodbc.drivers())
    for driver in _ODBC_DRIVER_PREFERENCE:
        if driver in available:
            return driver
    raise AppError(
        f"No supported SQL Server ODBC driver found. Install one of: {', '.join(_ODBC_DRIVER_PREFERENCE)}",
        status_code=500,
        code="odbc_driver_not_found",
    )


def build_connection_string(config: SqlServerConnectionConfig) -> str:
    server = config.server_host
    if config.instance_name:
        server = f"{server}\\{config.instance_name}"
    elif config.port:
        server = f"{server},{config.port}"
    parts: dict[str, str] = {
        "DRIVER": f"{{{_best_odbc_driver()}}}",
        "SERVER": server,
        "DATABASE": config.database_name,
        "Encrypt": "yes" if config.encrypt_connection else "no",
        "TrustServerCertificate": "yes" if config.trust_server_certificate else "no",
        "Connection Timeout": "10",
    }
    if config.use_windows_auth:
        parts["Trusted_Connection"] = "yes"
    else:
        parts["UID"] = config.username
        parts["PWD"] = config.password
    return ";".join(f"{key}={value}" for key, value in parts.items())


def test_connection(config: SqlServerConnectionConfig) -> None:
    # Read-only behavior must be enforced by the customer SQL Server account permissions.
    import pyodbc

    connection_string = build_connection_string(config)
    try:
        with pyodbc.connect(connection_string, timeout=10) as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT 1")
            cursor.fetchone()
    except Exception as exc:
        raw = str(exc).split("\n")[0][:300]
        # Strip credentials (PWD=...) before including in any error message
        detail = re.sub(r"(?i)PWD=[^;]*", "", raw).strip(";").strip()
        raise AppError(
            f"SQL Server connection test failed: {detail}",
            status_code=502,
            code="datasource_connection_failed",
        ) from None
