from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.sessions.models import RefreshToken
from app.sessions.service import SessionService, hash_token, new_token
from app.users.models import User


def test_refresh_token_hashing() -> None:
    token = new_token()
    assert hash_token(token) != token
    assert hash_token(token) == hash_token(token)


def test_refresh_token_rotation_reuse_detection_and_hash_only_storage(db_session: Session) -> None:
    user = User(
        email="session@example.com",
        full_name="Session User",
        password_hash="hash",
        is_internal_admin=True,
    )
    db_session.add(user)
    db_session.flush()

    service = SessionService(db_session)
    raw_token, stored = service.create_refresh_token(user)
    assert stored.token_hash == hash_token(raw_token)
    assert stored.token_hash != raw_token
    assert stored.revoked_at is None

    rotated_user, new_raw_token = service.rotate_refresh_token(raw_token)
    assert rotated_user.id == user.id
    assert new_raw_token != raw_token
    assert stored.revoked_at is not None

    with pytest.raises(AppError) as reuse_error:
        service.rotate_refresh_token(raw_token)
    assert reuse_error.value.code == "refresh_reuse_detected"
    assert stored.reused_at is not None
    sibling = service.db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_token(new_raw_token)))
    assert sibling is not None
    assert sibling.revoked_at is not None

    with pytest.raises(AppError) as revoked_error:
        service.rotate_refresh_token(new_raw_token)
    assert revoked_error.value.code == "refresh_reuse_detected"


def test_refresh_token_expiry_is_rejected(db_session: Session) -> None:
    user = User(
        email="expired-session@example.com",
        full_name="Expired Session User",
        password_hash="hash",
        is_internal_admin=True,
    )
    db_session.add(user)
    db_session.flush()

    raw_token, stored = SessionService(db_session).create_refresh_token(user)
    stored.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)

    with pytest.raises(AppError) as expired_error:
        SessionService(db_session).rotate_refresh_token(raw_token)
    assert expired_error.value.code == "refresh_expired"
