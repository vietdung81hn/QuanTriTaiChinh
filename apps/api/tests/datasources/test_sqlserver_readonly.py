import sys
from types import SimpleNamespace

from app.core.errors import AppError
from app.datasources.sqlserver import SqlServerConnectionConfig, build_connection_string
from app.datasources.sqlserver import test_connection as run_test_connection


def test_build_connection_string_uses_credentials_without_logging() -> None:
    connection_string = build_connection_string(
        SqlServerConnectionConfig(
            server_host="sql.example.com",
            port=1433,
            instance_name=None,
            database_name="Accounting",
            username="reader",
            password="secret",
            encrypt_connection=True,
            trust_server_certificate=False,
        )
    )
    assert "SERVER=sql.example.com,1433" in connection_string
    assert "DATABASE=Accounting" in connection_string
    assert "UID=reader" in connection_string
    assert "PWD=secret" in connection_string
    assert "Encrypt=yes" in connection_string


def test_connection_failure_raises_sanitized_error(monkeypatch) -> None:
    def fake_connect(connection_string: str, timeout: int):
        raise RuntimeError(f"login failed; {connection_string}")

    monkeypatch.setitem(sys.modules, "pyodbc", SimpleNamespace(
        connect=fake_connect,
        drivers=lambda: ["ODBC Driver 17 for SQL Server"],
    ))
    config = SqlServerConnectionConfig(
        server_host="sql.example.local",
        port=1433,
        instance_name=None,
        database_name="Accounting",
        username="reader",
        password="TopSecretPassword!",
        encrypt_connection=True,
        trust_server_certificate=False,
    )

    try:
        run_test_connection(config)
    except AppError as exc:
        assert exc.code == "datasource_connection_failed"
        assert "TopSecretPassword!" not in exc.message
        assert "PWD=" not in exc.message
    else:  # pragma: no cover - defensive
        raise AssertionError("Expected sanitized AppError")
