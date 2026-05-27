from collections.abc import Generator
from contextlib import contextmanager

from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_db
from app.main import create_app
from app.security.passwords import hash_password
from app.sessions.service import SessionService
from app.users.models import User


@contextmanager
def _client(db_session: Session) -> Generator[TestClient, None, None]:
    app = create_app()

    def override_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_db
    with TestClient(app) as client:
        yield client
    app.dependency_overrides.clear()


def test_internal_admin_login_otp_refresh_logout_and_current_user_contract(
    db_session: Session,
    monkeypatch,
) -> None:
    settings = get_settings()
    password = "CorrectHorse123"
    user = User(
        email="admin@example.com",
        full_name="Internal Admin",
        password_hash=hash_password(password),
        is_internal_admin=True,
        is_active=True,
        mfa_enabled=True,
    )
    db_session.add(user)
    db_session.commit()

    monkeypatch.setattr("app.mfa.service.secrets.randbelow", lambda _: 123456)

    with _client(db_session) as client:
        login_response = client.post("/auth/login", json={"email": user.email, "password": password})
        assert login_response.status_code == 200
        assert login_response.json()["mfa_required"] is True
        assert "challenge_id" in login_response.json()
        assert settings.access_cookie_name not in login_response.cookies
        assert settings.refresh_cookie_name not in login_response.cookies
        verify_response = client.post(
            "/auth/mfa/verify",
            json={"challenge_id": login_response.json()["challenge_id"], "code": "123456"},
        )
        assert verify_response.status_code == 200
        assert verify_response.json() == {"ok": True}
        assert settings.access_cookie_name in verify_response.cookies
        assert settings.refresh_cookie_name in verify_response.cookies
        assert settings.csrf_cookie_name in verify_response.cookies
        set_cookie_headers = ", ".join(verify_response.headers.get_list("set-cookie"))
        assert f"{settings.access_cookie_name}=" in set_cookie_headers
        assert f"{settings.refresh_cookie_name}=" in set_cookie_headers
        assert "HttpOnly" in set_cookie_headers
        assert "SameSite=lax" in set_cookie_headers

        csrf_token = verify_response.cookies[settings.csrf_cookie_name]
        me_response = client.get("/auth/me")
        assert me_response.status_code == 200
        assert me_response.json()["email"] == "admin@example.com"
        assert me_response.json()["is_internal_admin"] is True

        refresh_response = client.post("/auth/refresh", headers={"X-CSRF-Token": csrf_token})
        assert refresh_response.status_code == 200
        assert refresh_response.json() == {"ok": True}
        assert settings.refresh_cookie_name in refresh_response.cookies
        assert "token" not in refresh_response.text.lower()

        csrf_token = refresh_response.cookies[settings.csrf_cookie_name]
        logout_response = client.post("/auth/logout", headers={"X-CSRF-Token": csrf_token})
        assert logout_response.status_code == 204


def test_login_failure_returns_contract_error_without_session_cookies(db_session: Session) -> None:
    settings = get_settings()
    password = "CorrectHorse123"
    db_session.add(
        User(
            email="admin@example.com",
            full_name="Internal Admin",
            password_hash=hash_password(password),
            is_internal_admin=True,
            is_active=True,
        )
    )
    db_session.commit()

    with _client(db_session) as client:
        response = client.post("/auth/login", json={"email": "admin@example.com", "password": "WrongHorse123"})
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "invalid_credentials"
    assert settings.access_cookie_name not in response.cookies
    assert settings.refresh_cookie_name not in response.cookies


def test_current_user_contract_includes_resolved_permissions(db_session: Session) -> None:
    settings = get_settings()
    password = "CorrectHorse123"
    db_session.execute(
        text("INSERT INTO permissions (key, description) VALUES ('foundation.admin', 'Foundation admin')")
    )
    user = User(
        email="admin-permissions@example.com",
        full_name="Internal Admin",
        password_hash=hash_password(password),
        is_internal_admin=True,
        is_active=True,
    )
    db_session.add(user)
    db_session.flush()
    token = SessionService(db_session).create_access_token(user)
    db_session.commit()

    with _client(db_session) as client:
        client.cookies.set(settings.access_cookie_name, token)
        me_response = client.get("/auth/me")

    assert me_response.status_code == 200
    assert me_response.json()["permissions"] == ["foundation.admin"]
