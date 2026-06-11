from collections.abc import Generator
from contextlib import contextmanager
from datetime import datetime, timezone
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.dependencies import require_internal_admin
from app.core.config import get_settings
from app.db.context import set_app_context
from app.db.session import get_db
from app.main import create_app
from app.datasources.models import TenantDatasource
from app.observability.models import ErrorLog
from app.observability.service import record_error
from app.tenants.models import Tenant
from app.users.models import User


@contextmanager
def _client(db_session: Session, actor: User, *, raise_server_exceptions: bool = True):
    app = create_app()

    def override_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[require_internal_admin] = lambda: actor
    with TestClient(app, raise_server_exceptions=raise_server_exceptions) as client:
        yield app, client
    app.dependency_overrides.clear()


def _actor(db_session: Session) -> User:
    actor = User(
        email="internal@example.com", full_name="Internal Admin", password_hash="hash", is_internal_admin=True,
    )
    db_session.add(actor)
    db_session.flush()
    return actor


def test_record_error_redacts_and_persists(db_session: Session) -> None:
    try:
        raise ValueError("boom while connecting password=topsecret token=abc123")
    except ValueError as exc:
        record_error(source="task", message=str(exc), error_type="ValueError", exc=exc)

    row = db_session.scalar(select(ErrorLog).where(ErrorLog.source == "task"))
    assert row is not None
    assert "topsecret" not in row.message
    assert "abc123" not in row.message
    assert "***redacted***" in row.message
    assert row.traceback and "topsecret" not in row.traceback


def test_unhandled_exception_returns_generic_500_and_logs(db_session: Session) -> None:
    actor = _actor(db_session)
    with _client(db_session, actor, raise_server_exceptions=False) as (app, client):
        @app.get("/_boom")
        def _boom():
            raise RuntimeError("kaboom password=leakme")

        resp = client.get("/_boom")
        assert resp.status_code == 500
        body = resp.json()
        assert body["error"]["code"] == "internal_error"
        assert "leakme" not in resp.text
        assert "kaboom" not in resp.text  # internal detail must not leak

    row = db_session.scalar(select(ErrorLog).where(ErrorLog.path == "GET /_boom"))
    assert row is not None
    assert row.status_code == 500
    assert row.error_type == "RuntimeError"
    assert "leakme" not in (row.traceback or "")


def test_error_logs_list_and_resolve(db_session: Session) -> None:
    actor = _actor(db_session)
    db_session.add_all([
        ErrorLog(level="error", source="http", message="err one", resolved=False),
        ErrorLog(level="warning", source="task", message="err two", resolved=True),
    ])
    db_session.flush()

    with _client(db_session, actor) as (_app, client):
        listing = client.get("/admin/error-logs")
        assert listing.status_code == 200
        assert listing.json()["total"] == 2

        unresolved = client.get("/admin/error-logs", params={"resolved": "false"})
        assert unresolved.json()["total"] == 1
        target = unresolved.json()["items"][0]["id"]

        client.cookies.set(get_settings().csrf_cookie_name, "csrf")
        patched = client.patch(
            f"/admin/error-logs/{target}",
            headers={"X-CSRF-Token": "csrf"},
            json={"resolved": True, "resolution_note": "đã vá"},
        )
        assert patched.status_code == 200
        assert patched.json()["resolved"] is True
        assert patched.json()["resolution_note"] == "đã vá"


def test_admin_health(db_session: Session) -> None:
    actor = _actor(db_session)
    db_session.add(ErrorLog(level="error", source="http", message="recent", resolved=False))
    db_session.flush()

    with _client(db_session, actor) as (_app, client):
        resp = client.get("/admin/health")
        assert resp.status_code == 200
        body = resp.json()
        assert body["database_ok"] is True
        assert body["uptime_seconds"] >= 0
        assert body["errors_24h"] >= 1
        assert body["errors_unresolved"] >= 1


def test_health_datasources(db_session: Session, monkeypatch) -> None:
    actor = _actor(db_session)
    tenant = Tenant(name="Alpha", slug="alpha", status="active")
    db_session.add(tenant)
    db_session.flush()
    set_app_context(db_session, tenant_id=tenant.id)
    db_session.add(
        TenantDatasource(
            tenant_id=tenant.id, name="MISA", server_host="db.local", database_name="KETOAN",
            username="ro", use_windows_auth=True, is_active=True,
        )
    )
    db_session.flush()

    monkeypatch.setattr("app.observability.health.test_connection", lambda config: None)

    with _client(db_session, actor) as (_app, client):
        resp = client.get("/admin/health/datasources")
        assert resp.status_code == 200
        rows = resp.json()
        assert len(rows) == 1
        assert rows[0]["ok"] is True
        assert rows[0]["tenant_name"] == "Alpha"
