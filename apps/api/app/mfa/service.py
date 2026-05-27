from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.db.context import set_app_context
from app.mfa.adapters.smtp import get_email_delivery
from app.mfa.models import MfaChallenge
from app.users.models import User


def hash_code(code: str) -> str:
    return hashlib.sha256(code.encode()).hexdigest()


class MfaService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.settings = get_settings()

    def create_email_challenge(self, user: User, *, purpose: str = "login") -> tuple[MfaChallenge, str]:
        code = f"{secrets.randbelow(1_000_000):06d}"
        challenge = MfaChallenge(
            user_id=user.id,
            tenant_id=user.tenant_id,
            code_hash=hash_code(code),
            purpose=purpose,
            expires_at=datetime.now(timezone.utc) + timedelta(seconds=self.settings.otp_ttl_seconds),
            created_at=datetime.now(timezone.utc),
        )
        self.db.add(challenge)
        self.db.flush()
        get_email_delivery().send_otp(to_email=user.email, code=code)
        return challenge, code

    def verify(self, challenge_id: UUID, code: str) -> User:
        challenge = self.db.get(MfaChallenge, challenge_id)
        if challenge is None:
            raise AppError("Invalid MFA challenge", status_code=401, code="mfa_invalid")
        set_app_context(self.db, user_id=challenge.user_id, tenant_id=challenge.tenant_id)
        now = datetime.now(timezone.utc)
        if challenge.consumed_at is not None:
            raise AppError("MFA challenge already consumed", status_code=401, code="mfa_consumed")
        if challenge.expires_at < now:
            raise AppError("MFA challenge expired", status_code=401, code="mfa_expired")
        if challenge.attempt_count >= self.settings.otp_max_attempts:
            raise AppError("MFA attempts exceeded", status_code=429, code="mfa_attempts_exceeded")
        challenge.attempt_count += 1
        if not secrets.compare_digest(challenge.code_hash, hash_code(code)):
            self.db.flush()
            raise AppError("Invalid MFA code", status_code=401, code="mfa_code_invalid")
        challenge.consumed_at = now
        user = self.db.get(User, challenge.user_id)
        if user is None or not user.is_active:
            raise AppError("Invalid MFA user", status_code=401, code="mfa_user_invalid")
        self.db.flush()
        return user
