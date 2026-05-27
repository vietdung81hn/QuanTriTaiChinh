from collections.abc import Generator
from contextlib import contextmanager
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.auth.dependencies import require_internal_admin
from app.core.config import get_settings
from app.db.session import get_db
from app.main import create_app
from app.users.models import User


@contextmanager
def _client(db_session: Session, actor: User) -> Generator[TestClient, None, None]:
    app = create_app()

    def override_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[require_internal_admin] = lambda: actor
    with TestClient(app) as client:
        yield client
    app.dependency_overrides.clear()


def test_internal_admin_tenant_context_selection_is_explicit_and_audited(db_session: Session) -> None:
    settings = get_settings()
    tenant_id = uuid4()
    actor = User(
        email="context-admin@example.com",
        full_name="Context Admin",
        password_hash="hash",
        is_internal_admin=True,
    )
    db_session.add(actor)
    db_session.flush()
    db_session.execute(
        text("INSERT INTO tenants (id, name, slug) VALUES (:id, 'Context Tenant', 'context-tenant')"),
        {"id": tenant_id},
    )
    db_session.commit()

    with _client(db_session, actor) as client:
        client.cookies.set(settings.csrf_cookie_name, "csrf")
        response = client.post(
            "/tenants/context",
            headers={"X-CSRF-Token": "csrf"},
            json={"tenant_id": str(tenant_id)},
        )

    assert response.status_code == 200
    assert response.json() == {"tenant_id": str(tenant_id)}
    db_session.execute(text("SELECT set_config('app.tenant_id', :tenant_id, true)"), {"tenant_id": str(tenant_id)})
    assert (
        db_session.scalar(
            text(
                """
                SELECT event_type
                FROM audit_logs
                WHERE tenant_id = :tenant_id
                    AND event_type = 'internal_admin_tenant_context_selected'
                """
            ),
            {"tenant_id": tenant_id},
        )
        == "internal_admin_tenant_context_selected"
    )


def test_internal_admin_tenant_context_missing_tenant_returns_404(db_session: Session) -> None:
    settings = get_settings()
    actor = User(
        email="missing-context-admin@example.com",
        full_name="Missing Context Admin",
        password_hash="hash",
        is_internal_admin=True,
    )
    db_session.add(actor)
    db_session.flush()

    with _client(db_session, actor) as client:
        client.cookies.set(settings.csrf_cookie_name, "csrf")
        response = client.post(
            "/tenants/context",
            headers={"X-CSRF-Token": "csrf"},
            json={"tenant_id": str(uuid4())},
        )

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "tenant_not_found"
