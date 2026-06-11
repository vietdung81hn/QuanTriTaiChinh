from collections.abc import Generator
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.auth.dependencies import require_internal_admin
from app.core.config import get_settings
from app.db.context import set_app_context
from app.db.session import get_db
from app.main import create_app
from app.audit.models import AuditLog
from app.sessions.models import RefreshToken
from app.sessions.service import hash_token
from app.tenants.models import Tenant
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


def _seed(db_session: Session) -> tuple[User, Tenant, Tenant]:
    actor = User(
        email="internal@example.com",
        full_name="Internal Admin",
        password_hash="hash",
        is_internal_admin=True,
    )
    db_session.add(actor)
    tenant_a = Tenant(name="Alpha", slug="alpha", status="active", mfa_required_for_admin=True)
    tenant_b = Tenant(name="Beta", slug="beta", status="suspended")
    db_session.add_all([tenant_a, tenant_b])
    db_session.flush()
    return actor, tenant_a, tenant_b


def test_audit_logs_visible_across_tenants(db_session: Session) -> None:
    actor, tenant_a, tenant_b = _seed(db_session)

    # Insert one audit row per tenant (WITH CHECK requires the row's tenant context).
    set_app_context(db_session, tenant_id=tenant_a.id)
    db_session.add(AuditLog(tenant_id=tenant_a.id, actor_user_id=actor.id, event_type="login_success"))
    db_session.flush()
    set_app_context(db_session, tenant_id=tenant_b.id)
    db_session.add(AuditLog(tenant_id=tenant_b.id, event_type="login_failed", metadata_json={"email": "x@y.z"}))
    db_session.flush()

    with _client(db_session, actor) as client:
        resp = client.get("/admin/audit-logs")
        assert resp.status_code == 200
        body = resp.json()
        assert body["total"] == 2
        events = {item["event_type"] for item in body["items"]}
        assert events == {"login_success", "login_failed"}
        # actor email joined in
        login = next(i for i in body["items"] if i["event_type"] == "login_success")
        assert login["actor_email"] == "internal@example.com"
        assert login["tenant_name"] == "Alpha"

        # event_type filter
        filtered = client.get("/admin/audit-logs", params={"event_type": "login_failed"})
        assert filtered.status_code == 200
        assert filtered.json()["total"] == 1


def test_overview_aggregates(db_session: Session) -> None:
    actor, tenant_a, tenant_b = _seed(db_session)
    set_app_context(db_session, tenant_id=tenant_a.id)
    db_session.add(AuditLog(tenant_id=tenant_a.id, actor_user_id=actor.id, event_type="login_success"))
    db_session.flush()

    with _client(db_session, actor) as client:
        resp = client.get("/admin/overview")
        assert resp.status_code == 200
        body = resp.json()
        assert body["tenants_total"] == 2
        assert body["tenants_active"] == 1
        assert body["tenants_suspended"] == 1
        assert body["tenants_mfa_required"] == 1
        assert body["users_active"] == 1
        assert any(a["event_type"] == "login_success" for a in body["activity_24h"])


def test_sessions_list_and_revoke(db_session: Session) -> None:
    actor, tenant_a, _ = _seed(db_session)
    family_id = uuid4()
    now = datetime.now(timezone.utc)
    set_app_context(db_session, tenant_id=tenant_a.id)
    db_session.add(
        RefreshToken(
            user_id=actor.id,
            tenant_id=tenant_a.id,
            token_hash=hash_token("raw-token"),
            session_id=uuid4(),
            family_id=family_id,
            expires_at=now + timedelta(days=1),
            created_at=now,
        )
    )
    db_session.flush()

    with _client(db_session, actor) as client:
        listing = client.get("/admin/sessions")
        assert listing.status_code == 200
        rows = listing.json()
        assert len(rows) == 1
        assert rows[0]["family_id"] == str(family_id)
        assert rows[0]["user_email"] == "internal@example.com"
        # never leak token material
        assert "token_hash" not in listing.text

        client.cookies.set(get_settings().csrf_cookie_name, "csrf")
        revoke = client.post(f"/admin/sessions/{family_id}/revoke", headers={"X-CSRF-Token": "csrf"})
        assert revoke.status_code == 200
        assert revoke.json()["revoked"] == 1

        after = client.get("/admin/sessions")
        assert after.json() == []
