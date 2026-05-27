from collections.abc import Generator
from contextlib import contextmanager
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.core.config import get_settings
from app.db.context import set_app_context
from app.db.session import get_db
from app.main import create_app
from app.users.models import User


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


def test_tenant_admin_can_list_and_create_users_contract(db_session: Session) -> None:
    settings = get_settings()
    tenant_id = uuid4()
    actor_id = uuid4()
    db_session.execute(
        text(
            """
            INSERT INTO tenants (id, name, slug, allow_tenant_user_management)
            VALUES (:id, 'User Tenant', 'user-tenant', true)
            """
        ),
        {"id": tenant_id},
    )
    db_session.execute(text("SELECT set_config('app.tenant_id', :tenant_id, true)"), {"tenant_id": str(tenant_id)})
    db_session.execute(
        text(
            """
            INSERT INTO users (id, tenant_id, email, full_name, password_hash, is_tenant_admin)
            VALUES (:id, :tenant_id, 'tenant-admin@example.com', 'Tenant Admin', 'hash', true)
            """
        ),
        {"id": actor_id, "tenant_id": tenant_id},
    )
    db_session.flush()
    actor = db_session.get(User, actor_id)
    assert actor is not None

    with _client(db_session, actor) as client:
        list_response = client.get("/users")
        assert list_response.status_code == 200
        assert [user["email"] for user in list_response.json()] == ["tenant-admin@example.com"]

        client.cookies.set(settings.csrf_cookie_name, "csrf")
        create_response = client.post(
            "/users",
            headers={"X-CSRF-Token": "csrf"},
            json={
                "email": "analyst@example.com",
                "full_name": "Analyst User",
                "password": "AnalystPassword123",
                "is_tenant_admin": False,
            },
        )
        assert create_response.status_code == 201
        assert create_response.json()["email"] == "analyst@example.com"
        assert "AnalystPassword123" not in create_response.text


def test_non_admin_tenant_user_cannot_create_users_even_when_management_enabled(db_session: Session) -> None:
    settings = get_settings()
    tenant_id = uuid4()
    actor_id = uuid4()
    db_session.execute(
        text(
            """
            INSERT INTO tenants (id, name, slug, allow_tenant_user_management)
            VALUES (:id, 'Regular User Tenant', 'regular-user-tenant', true)
            """
        ),
        {"id": tenant_id},
    )
    db_session.execute(text("SELECT set_config('app.tenant_id', :tenant_id, true)"), {"tenant_id": str(tenant_id)})
    db_session.execute(
        text(
            """
            INSERT INTO users (id, tenant_id, email, full_name, password_hash, is_tenant_admin)
            VALUES (:id, :tenant_id, 'regular@example.com', 'Regular User', 'hash', false)
            """
        ),
        {"id": actor_id, "tenant_id": tenant_id},
    )
    db_session.flush()
    actor = db_session.get(User, actor_id)
    assert actor is not None

    with _client(db_session, actor) as client:
        client.cookies.set(settings.csrf_cookie_name, "csrf")
        response = client.post(
            "/users",
            headers={"X-CSRF-Token": "csrf"},
            json={
                "email": "blocked@example.com",
                "full_name": "Blocked User",
                "password": "BlockedPassword123",
                "is_tenant_admin": False,
            },
        )

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "tenant_admin_required"
