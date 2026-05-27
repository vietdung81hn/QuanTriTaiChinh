from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.mfa.service import MfaService, hash_code
from app.users.models import User


def test_hash_code_does_not_store_raw_code() -> None:
    assert hash_code("123456") != "123456"
    assert hash_code("123456") == hash_code("123456")


def test_email_otp_challenge_lifecycle_and_hash_only_storage(
    db_session: Session,
    monkeypatch,
) -> None:
    user = User(
        email="otp@example.com",
        full_name="OTP User",
        password_hash="hash",
        is_internal_admin=True,
    )
    db_session.add(user)
    db_session.flush()
    monkeypatch.setattr("app.mfa.service.secrets.randbelow", lambda _: 123456)

    challenge, raw_code = MfaService(db_session).create_email_challenge(user)
    assert raw_code == "123456"
    assert challenge.code_hash != raw_code
    assert challenge.consumed_at is None
    assert challenge.attempt_count == 0

    verified_user = MfaService(db_session).verify(challenge.id, raw_code)
    assert verified_user.id == user.id
    assert challenge.consumed_at is not None

    with pytest.raises(AppError) as consumed_error:
        MfaService(db_session).verify(challenge.id, raw_code)
    assert consumed_error.value.code == "mfa_consumed"


def test_email_otp_expiry_and_attempt_limit(db_session: Session, monkeypatch) -> None:
    user = User(
        email="otp-expiry@example.com",
        full_name="OTP Expiry User",
        password_hash="hash",
        is_internal_admin=True,
    )
    db_session.add(user)
    db_session.flush()
    monkeypatch.setattr("app.mfa.service.secrets.randbelow", lambda _: 654321)

    expired, raw_code = MfaService(db_session).create_email_challenge(user)
    expired.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
    with pytest.raises(AppError) as expired_error:
        MfaService(db_session).verify(expired.id, raw_code)
    assert expired_error.value.code == "mfa_expired"

    active, _ = MfaService(db_session).create_email_challenge(user)
    for _ in range(3):
        with pytest.raises(AppError) as invalid_error:
            MfaService(db_session).verify(active.id, "000000")
        assert invalid_error.value.code == "mfa_code_invalid"

    with pytest.raises(AppError) as attempts_error:
        MfaService(db_session).verify(active.id, "000000")
    assert attempts_error.value.code == "mfa_attempts_exceeded"
