from collections.abc import Generator
from contextlib import contextmanager
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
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


def test_report_catalog_and_definition_contract(db_session: Session) -> None:
    tenant_id = uuid4()
    user_id = uuid4()
    role_id = uuid4()
    permission_id = uuid4()
    report_id = uuid4()
    db_session.execute(
        text("INSERT INTO tenants (id, name, slug) VALUES (:id, 'Report Contract Tenant', 'report-contract')"),
        {"id": tenant_id},
    )
    db_session.execute(text("SELECT set_config('app.tenant_id', :tenant_id, true)"), {"tenant_id": str(tenant_id)})
    db_session.execute(
        text(
            """
            INSERT INTO users (id, tenant_id, email, full_name, password_hash)
            VALUES (:id, :tenant_id, 'report-user@example.com', 'Report User', 'hash')
            """
        ),
        {"id": user_id, "tenant_id": tenant_id},
    )
    db_session.execute(
        text("INSERT INTO roles (id, tenant_id, key, name) VALUES (:id, :tenant_id, 'viewer', 'Viewer')"),
        {"id": role_id, "tenant_id": tenant_id},
    )
    db_session.execute(
        text("INSERT INTO permissions (id, key, description) VALUES (:id, 'reports.view', 'View reports')"),
        {"id": permission_id},
    )
    db_session.execute(
        text("INSERT INTO role_permissions (tenant_id, role_id, permission_id) VALUES (:tenant_id, :role_id, :permission_id)"),
        {"tenant_id": tenant_id, "role_id": role_id, "permission_id": permission_id},
    )
    db_session.execute(
        text("INSERT INTO user_roles (tenant_id, user_id, role_id) VALUES (:tenant_id, :user_id, :role_id)"),
        {"tenant_id": tenant_id, "user_id": user_id, "role_id": role_id},
    )
    db_session.execute(
        text(
            """
            INSERT INTO report_templates
                (id, key, name, scope, required_permission, definition, version)
            VALUES
                (
                    :id,
                    'foundation-report',
                    'Foundation Report',
                    'global',
                    'reports.view',
                    '{"datasets": [], "filters": [], "visuals": [], "layout": {}}',
                    3
                )
            """
        ),
        {"id": report_id},
    )
    db_session.flush()
    actor = db_session.get(User, user_id)
    assert actor is not None

    with _client(db_session, actor) as client:
        list_response = client.get("/reports")
        assert list_response.status_code == 200
        assert list_response.json()[0]["key"] == "foundation-report"
        assert list_response.json()[0]["version"] == 3

        definition_response = client.get(f"/reports/{report_id}")
        assert definition_response.status_code == 200
        assert definition_response.json()["definition"]["layout"] == {}
