from collections.abc import Generator
from contextlib import contextmanager
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.rate_limit import InMemoryRateLimiter, RedisRateLimiter, limiter as endpoint_limiter
from app.db.session import get_db
from app.main import create_app
from app.security.passwords import hash_password
from app.users.models import User


def test_in_memory_rate_limiter_blocks_after_limit() -> None:
    limiter = InMemoryRateLimiter()
    limiter.check("login:127.0.0.1", limit=2)
    limiter.check("login:127.0.0.1", limit=2)
    try:
        limiter.check("login:127.0.0.1", limit=2)
    except AppError as exc:
        assert exc.code == "rate_limited"
    else:  # pragma: no cover
        raise AssertionError("expected rate limit")


@contextmanager
def _client(db_session: Session) -> Generator[TestClient, None, None]:
    app = create_app()

    def override_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_db
    with TestClient(app) as client:
        yield client
    app.dependency_overrides.clear()


def test_login_endpoint_rate_limit_blocks_repeated_attempts(db_session: Session, monkeypatch) -> None:
    endpoint_limiter._hits.clear()
    settings = get_settings()
    monkeypatch.setattr(settings, "rate_limit_auth_per_minute", 1)
    db_session.add(
        User(
            email="limited@example.com",
            full_name="Limited User",
            password_hash=hash_password("CorrectPassword123"),
            is_internal_admin=True,
            is_active=True,
        )
    )
    db_session.commit()

    with _client(db_session) as client:
        first = client.post(
            "/auth/login",
            headers={"X-Forwarded-For": "203.0.113.10"},
            json={"email": "limited@example.com", "password": "wrong-password"},
        )
        second = client.post(
            "/auth/login",
            headers={"X-Forwarded-For": "203.0.113.10"},
            json={"email": "limited@example.com", "password": "wrong-password"},
        )

    assert first.status_code == 401
    assert second.status_code == 429
    assert second.json()["error"]["code"] == "rate_limited"


def _make_redis_limiter(script_return_value) -> RedisRateLimiter:
    mock_script = MagicMock(return_value=script_return_value)
    mock_redis = MagicMock()
    mock_redis.register_script.return_value = mock_script
    with patch("redis.Redis.from_url", return_value=mock_redis):
        return RedisRateLimiter("redis://localhost:6379")


def test_redis_rate_limiter_blocks_when_script_returns_zero() -> None:
    rl = _make_redis_limiter(script_return_value=0)
    with pytest.raises(AppError) as exc_info:
        rl.check("test:key", limit=5)
    assert exc_info.value.code == "rate_limited"


def test_redis_rate_limiter_fails_open_on_connection_error() -> None:
    import redis.exceptions

    mock_script = MagicMock(side_effect=redis.exceptions.ConnectionError("down"))
    mock_redis = MagicMock()
    mock_redis.register_script.return_value = mock_script
    with patch("redis.Redis.from_url", return_value=mock_redis):
        rl = RedisRateLimiter("redis://localhost:6379")
    rl.check("test:key", limit=5)  # must not raise
