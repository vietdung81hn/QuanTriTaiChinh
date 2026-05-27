from collections.abc import Generator
from contextlib import contextmanager

from fastapi.testclient import TestClient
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


def test_internal_admin_can_create_and_list_tenants_contract(db_session: Session) -> None:
    settings = get_settings()
    actor = User(
        email="internal@example.com",
        full_name="Internal Admin",
        password_hash="hash",
        is_internal_admin=True,
    )
    db_session.add(actor)
    db_session.flush()

    with _client(db_session, actor) as client:
        client.cookies.set(settings.csrf_cookie_name, "csrf")
        response = client.post(
            "/tenants",
            headers={"X-CSRF-Token": "csrf"},
            json={
                "name": "Acme Finance",
                "slug": "acme",
                "allow_tenant_user_management": True,
                "mfa_required_for_admin": True,
                "admin_email": "tenant-admin@example.com",
                "admin_full_name": "Tenant Admin",
                "admin_password": "TenantPassword123",
            },
        )
        assert response.status_code == 201
        assert response.json()["slug"] == "acme"
        assert "admin_password" not in response.text

        list_response = client.get("/tenants")
        assert list_response.status_code == 200
        assert [tenant["slug"] for tenant in list_response.json()] == ["acme"]
