from collections.abc import Generator
from contextlib import contextmanager
from dataclasses import dataclass
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.core.config import get_settings
from app.db.context import set_app_context
from app.db.session import get_db
from app.main import create_app
from app.security.secrets import StoredSecret
from app.users.models import User


@dataclass
class FakeSecretProvider:
    value: str = ""

    def store(self, tenant_id: str, name: str, value: str) -> StoredSecret:
        self.value = value
        return StoredSecret(encrypted_payload="encrypted-placeholder")

    def reveal(self, secret: StoredSecret) -> str:
        return self.value


@contextmanager
def _client(db_session: Session, actor: User) -> Generator[TestClient, None, None]:
    app = create_app()

    def override_db() -> Generator[Session, None, None]:
        yield db_session

    def override_current_user() -> User:
        set_app_context(db_session, user_id=actor.id, tenant_id=actor.tenant_id)
        return actor

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = override_current_user
    with TestClient(app) as client:
        yield client
    app.dependency_overrides.clear()


def test_datasource_metadata_contract_excludes_secret_material(
    db_session: Session,
    monkeypatch,
) -> None:
    settings = get_settings()
    tenant_id = uuid4()
    actor_id = uuid4()
    provider = FakeSecretProvider()
    monkeypatch.setattr("app.datasources.service.get_secret_provider", lambda: provider)
    monkeypatch.setattr("app.datasources.service.test_connection", lambda config: None)
    db_session.execute(
        text("INSERT INTO tenants (id, name, slug) VALUES (:id, 'Datasource Tenant', 'datasource-tenant')"),
        {"id": tenant_id},
    )
    db_session.execute(text("SELECT set_config('app.tenant_id', :tenant_id, true)"), {"tenant_id": str(tenant_id)})
    db_session.execute(
        text(
            """
            INSERT INTO users (id, tenant_id, email, full_name, password_hash, is_tenant_admin)
            VALUES (:id, :tenant_id, 'datasource-admin@example.com', 'Datasource Admin', 'hash', true)
            """
        ),
        {"id": actor_id, "tenant_id": tenant_id},
    )
    db_session.flush()
    actor = db_session.get(User, actor_id)
    assert actor is not None

    with _client(db_session, actor) as client:
        assert client.get("/datasources").json() == []

        client.cookies.set(settings.csrf_cookie_name, "csrf")
        create_response = client.post(
            "/datasources",
            headers={"X-CSRF-Token": "csrf"},
            json={
                "name": "ERP",
                "server_host": "sql.example.local",
                "port": 1433,
                "database_name": "Accounting",
                "username": "readonly_user",
                "password": "DatasourcePassword123",
            },
        )
        assert create_response.status_code == 201
        payload = create_response.json()
        assert payload["name"] == "ERP"
        assert payload["has_secret"] is True
        assert "password" not in payload
        assert "secret_ref" not in payload
        assert "DatasourcePassword123" not in create_response.text

        test_response = client.post(
            f"/datasources/{payload['id']}/test",
            headers={"X-CSRF-Token": "csrf"},
        )
        assert test_response.status_code == 200
        assert test_response.json() == {"ok": True, "message": "Connection succeeded"}
