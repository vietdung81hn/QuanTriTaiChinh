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


def _seed_report_builder_user(db_session: Session) -> User:
    tenant_id = uuid4()
    user_id = uuid4()
    role_id = uuid4()
    edit_permission_id = uuid4()
    view_permission_id = uuid4()

    db_session.execute(
        text("INSERT INTO tenants (id, name, slug) VALUES (:id, 'Builder Tenant', 'builder-tenant')"),
        {"id": tenant_id},
    )
    db_session.execute(text("SELECT set_config('app.tenant_id', :tenant_id, true)"), {"tenant_id": str(tenant_id)})
    db_session.execute(
        text(
            """
            INSERT INTO users (id, tenant_id, email, full_name, password_hash)
            VALUES (:id, :tenant_id, 'builder@example.com', 'Builder User', 'hash')
            """
        ),
        {"id": user_id, "tenant_id": tenant_id},
    )
    db_session.execute(
        text("INSERT INTO roles (id, tenant_id, key, name) VALUES (:id, :tenant_id, 'builder', 'Builder')"),
        {"id": role_id, "tenant_id": tenant_id},
    )
    db_session.execute(
        text(
            """
            INSERT INTO permissions (id, key, description) VALUES
                (:edit_id, 'report_builder.edit', 'Edit report templates'),
                (:view_id, 'report_builder.view', 'View report builder')
            """
        ),
        {"edit_id": edit_permission_id, "view_id": view_permission_id},
    )
    for permission_id in (edit_permission_id, view_permission_id):
        db_session.execute(
            text("INSERT INTO role_permissions (tenant_id, role_id, permission_id) VALUES (:tenant_id, :role_id, :permission_id)"),
            {"tenant_id": tenant_id, "role_id": role_id, "permission_id": permission_id},
        )
    db_session.execute(
        text("INSERT INTO user_roles (tenant_id, user_id, role_id) VALUES (:tenant_id, :user_id, :role_id)"),
        {"tenant_id": tenant_id, "user_id": user_id, "role_id": role_id},
    )
    db_session.flush()
    actor = db_session.get(User, user_id)
    assert actor is not None
    return actor


def _seed_view_only_user(db_session: Session) -> User:
    """Tenant user that can VIEW report builder reports but has no report_builder.edit."""
    tenant_id = uuid4()
    user_id = uuid4()
    role_id = uuid4()
    view_permission_id = uuid4()

    db_session.execute(
        text("INSERT INTO tenants (id, name, slug) VALUES (:id, 'Viewer Report Tenant', 'viewer-report-tenant')"),
        {"id": tenant_id},
    )
    db_session.execute(text("SELECT set_config('app.tenant_id', :tenant_id, true)"), {"tenant_id": str(tenant_id)})
    db_session.execute(
        text(
            """
            INSERT INTO users (id, tenant_id, email, full_name, password_hash)
            VALUES (:id, :tenant_id, 'report-viewer@example.com', 'Report Viewer', 'hash')
            """
        ),
        {"id": user_id, "tenant_id": tenant_id},
    )
    db_session.execute(
        text("INSERT INTO roles (id, tenant_id, key, name) VALUES (:id, :tenant_id, 'report_viewer', 'Report Viewer')"),
        {"id": role_id, "tenant_id": tenant_id},
    )
    db_session.execute(
        text("INSERT INTO permissions (id, key, description) VALUES (:id, 'report_builder.view', 'View report builder')"),
        {"id": view_permission_id},
    )
    db_session.execute(
        text("INSERT INTO role_permissions (tenant_id, role_id, permission_id) VALUES (:tenant_id, :role_id, :permission_id)"),
        {"tenant_id": tenant_id, "role_id": role_id, "permission_id": view_permission_id},
    )
    db_session.execute(
        text("INSERT INTO user_roles (tenant_id, user_id, role_id) VALUES (:tenant_id, :user_id, :role_id)"),
        {"tenant_id": tenant_id, "user_id": user_id, "role_id": role_id},
    )
    db_session.flush()
    actor = db_session.get(User, user_id)
    assert actor is not None
    return actor


def _seed_supplemental_template(db_session: Session, tenant_id, key: str) -> None:
    """Tenant-scoped report whose required_permission is report_builder.view (viewable by both seeded users)."""
    db_session.execute(
        text(
            """
            INSERT INTO report_templates (id, tenant_id, key, name, scope, required_permission, definition, version)
            VALUES (:id, :tenant_id, :key, :key, 'tenant', 'report_builder.view',
                    '{"datasets": [], "filters": [], "visuals": [], "layout": {}}', 1)
            """
        ),
        {"id": uuid4(), "tenant_id": tenant_id, "key": key},
    )
    db_session.flush()


def test_supplemental_data_editor_can_upsert_and_delete(db_session: Session) -> None:
    actor = _seed_report_builder_user(db_session)
    settings = get_settings()
    _seed_supplemental_template(db_session, actor.tenant_id, "supp_report")

    with _client(db_session, actor) as client:
        client.cookies.set(settings.csrf_cookie_name, "csrf")
        put = client.put(
            "/reports/supp_report/supplemental",
            headers={"X-CSRF-Token": "csrf"},
            json={"scope": "row", "row_key": "r1", "period": "2026-01", "data": {"note": "x"}},
        )
        assert put.status_code == 200
        entry_id = put.json()["id"]

        delete = client.delete(f"/reports/supplemental/{entry_id}", headers={"X-CSRF-Token": "csrf"})
        assert delete.status_code == 204


def test_supplemental_data_blocks_view_only_user(db_session: Session) -> None:
    """Regression: a user who can VIEW a report must NOT be able to write/delete its supplemental data."""
    actor = _seed_view_only_user(db_session)
    settings = get_settings()
    _seed_supplemental_template(db_session, actor.tenant_id, "supp_report")

    with _client(db_session, actor) as client:
        # Read access is allowed.
        assert client.get("/reports/supp_report/supplemental").status_code == 200

        client.cookies.set(settings.csrf_cookie_name, "csrf")
        put = client.put(
            "/reports/supp_report/supplemental",
            headers={"X-CSRF-Token": "csrf"},
            json={"scope": "row", "row_key": "r1", "period": "2026-01", "data": {"note": "x"}},
        )
        assert put.status_code == 403
        assert put.json()["error"]["code"] == "forbidden"

        delete = client.delete(f"/reports/supplemental/{uuid4()}", headers={"X-CSRF-Token": "csrf"})
        assert delete.status_code == 403
        assert delete.json()["error"]["code"] == "forbidden"


def _plan_table_definition(label: str = "Revenue") -> dict:
    return {
        "datasets": {},
        "filters": {},
        "visuals": {},
        "layout": {},
        "report_type": "plan_table",
        "grid": {
            "rows": [
                {
                    "kind": "bound",
                    "key": "rev_511",
                    "label": label,
                    "binding": {
                        "handler_key": "ledger.account_movement",
                        "mode": "basic",
                        "params": {"account_code": "511", "side": "credit"},
                    },
                }
            ]
        },
    }


def test_report_template_crud_contract(db_session: Session) -> None:
    actor = _seed_report_builder_user(db_session)
    settings = get_settings()

    with _client(db_session, actor) as client:
        client.cookies.set(settings.csrf_cookie_name, "csrf")
        create_response = client.post(
            "/reports",
            headers={"X-CSRF-Token": "csrf"},
            json={
                "key": "builder_plan",
                "name": "Builder Plan",
                "scope": "tenant",
                "required_permission": "report_builder.view",
                "definition": _plan_table_definition(),
            },
        )
        assert create_response.status_code == 201
        report_id = create_response.json()["id"]

        update_response = client.put(
            f"/reports/{report_id}",
            headers={"X-CSRF-Token": "csrf"},
            json={"name": "Builder Plan Updated", "definition": _plan_table_definition("Revenue Updated")},
        )
        assert update_response.status_code == 200
        assert update_response.json()["name"] == "Builder Plan Updated"

        definition_response = client.get(f"/reports/{report_id}")
        assert definition_response.status_code == 200
        assert definition_response.json()["definition"]["grid"]["rows"][0]["label"] == "Revenue Updated"

        delete_response = client.delete(f"/reports/{report_id}", headers={"X-CSRF-Token": "csrf"})
        assert delete_response.status_code == 204

        set_app_context(db_session, user_id=actor.id, tenant_id=actor.tenant_id)
        active = db_session.scalar(
            text("SELECT is_active FROM report_templates WHERE id = :id"),
            {"id": report_id},
        )
        assert active is False
        events = set(
            db_session.scalars(
                text(
                    """
                    SELECT event_type
                    FROM audit_logs
                    WHERE target_type = 'report_template'
                    """
                )
            )
        )
        assert {"report_template_created", "report_template_updated", "report_template_deleted"} <= events


def test_report_template_create_rejects_unknown_handler_key(db_session: Session) -> None:
    actor = _seed_report_builder_user(db_session)
    settings = get_settings()
    definition = _plan_table_definition()
    definition["grid"]["rows"][0]["binding"]["handler_key"] = "unknown.handler"

    with _client(db_session, actor) as client:
        client.cookies.set(settings.csrf_cookie_name, "csrf")
        response = client.post(
            "/reports",
            headers={"X-CSRF-Token": "csrf"},
            json={
                "key": "bad_builder_plan",
                "name": "Bad Builder Plan",
                "scope": "tenant",
                "required_permission": "report_builder.view",
                "definition": definition,
            },
        )
        assert response.status_code == 400
        assert response.json()["error"]["code"] == "report_template_invalid"
