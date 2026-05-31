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


def _seed_user_manager_role(db: Session, tenant_id, user_id) -> None:
    db.execute(
        text(
            """
            INSERT INTO permissions (id, key, description)
            VALUES (uuid_generate_v4(), 'admin.users.manage', 'Manage tenant users')
            ON CONFLICT (key) DO NOTHING
            """
        )
    )
    db.execute(
        text(
            """
            INSERT INTO roles (id, tenant_id, key, name, is_system)
            SELECT uuid_generate_v4(), NULL, 'tenant_admin', 'Tenant Admin', true
            WHERE NOT EXISTS (SELECT 1 FROM roles WHERE tenant_id IS NULL AND key = 'tenant_admin')
            """
        )
    )
    db.execute(
        text(
            """
            INSERT INTO role_permissions (id, tenant_id, role_id, permission_id)
            SELECT uuid_generate_v4(), NULL, r.id, p.id
            FROM roles r, permissions p
            WHERE r.tenant_id IS NULL AND r.key = 'tenant_admin' AND p.key = 'admin.users.manage'
            ON CONFLICT (role_id, permission_id) DO NOTHING
            """
        )
    )
    db.execute(
        text(
            """
            INSERT INTO user_roles (id, tenant_id, user_id, role_id)
            SELECT uuid_generate_v4(), :tenant_id, :user_id, r.id
            FROM roles r
            WHERE r.tenant_id IS NULL AND r.key = 'tenant_admin'
            ON CONFLICT (user_id, role_id) DO NOTHING
            """
        ),
        {"tenant_id": tenant_id, "user_id": user_id},
    )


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
    _seed_user_manager_role(db_session, tenant_id, actor_id)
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
    assert response.json()["error"]["code"] == "user_management_required"
