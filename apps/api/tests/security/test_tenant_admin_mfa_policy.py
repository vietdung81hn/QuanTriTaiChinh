from collections.abc import Generator
from contextlib import contextmanager
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_db
from app.main import create_app
from app.security.passwords import hash_password


@contextmanager
def _client(db_session: Session) -> Generator[TestClient, None, None]:
    app = create_app()

    def override_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_db
    with TestClient(app) as client:
        yield client
    app.dependency_overrides.clear()


def _insert_tenant_admin(
    db: Session,
    *,
    tenant_id,
    email: str,
    password: str,
    mfa_required: bool,
) -> None:
    db.execute(
        text(
            """
            INSERT INTO tenants (id, name, slug, mfa_required_for_admin)
            VALUES (:tenant_id, :name, :slug, :mfa_required)
            """
        ),
        {
            "tenant_id": tenant_id,
            "name": email,
            "slug": email.split("@")[0].replace(".", "-"),
            "mfa_required": mfa_required,
        },
    )
    db.execute(text("SELECT set_config('app.tenant_id', :tenant_id, true)"), {"tenant_id": str(tenant_id)})
    db.execute(
        text(
            """
            INSERT INTO users
                (tenant_id, email, full_name, password_hash, is_tenant_admin, mfa_enabled, mfa_type)
            VALUES
                (:tenant_id, :email, 'Tenant Admin', :password_hash, true, :mfa_enabled, :mfa_type)
            """
        ),
        {
            "tenant_id": tenant_id,
            "email": email,
            "password_hash": hash_password(password),
            "mfa_enabled": mfa_required,
            "mfa_type": "email" if mfa_required else None,
        },
    )
    db.commit()


def test_tenant_admin_mfa_policy_is_enforced_at_login(db_session: Session, monkeypatch) -> None:
    settings = get_settings()
    password = "TenantPassword123"
    tenant_with_mfa = uuid4()
    tenant_without_mfa = uuid4()
    _insert_tenant_admin(
        db_session,
        tenant_id=tenant_with_mfa,
        email="mfa-admin@example.com",
        password=password,
        mfa_required=True,
    )
    _insert_tenant_admin(
        db_session,
        tenant_id=tenant_without_mfa,
        email="plain-admin@example.com",
        password=password,
        mfa_required=False,
    )
    monkeypatch.setattr("app.mfa.service.secrets.randbelow", lambda _: 111111)

    with _client(db_session) as client:
        mfa_response = client.post("/auth/login", json={"email": "mfa-admin@example.com", "password": password})
        assert mfa_response.status_code == 200
        assert mfa_response.json()["mfa_required"] is True
        assert "challenge_id" in mfa_response.json()
        assert settings.access_cookie_name not in mfa_response.cookies

        plain_response = client.post("/auth/login", json={"email": "plain-admin@example.com", "password": password})
        assert plain_response.status_code == 200
        assert plain_response.json() == {"mfa_required": False, "challenge_id": None}
        assert settings.access_cookie_name in plain_response.cookies
        assert settings.refresh_cookie_name in plain_response.cookies
