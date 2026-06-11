from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.db.context import set_app_context
from app.sessions.models import RefreshToken
from app.users.models import User


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def new_token() -> str:
    return secrets.token_urlsafe(48)


class SessionService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.settings = get_settings()

    def create_access_token(self, user: User) -> str:
        expires = int((datetime.now(timezone.utc) + timedelta(seconds=self.settings.access_token_ttl_seconds)).timestamp())
        payload = f"{user.id}:{expires}"
        signature = hmac.new(
            self.settings.aes_encryption_key.encode(), payload.encode(), hashlib.sha256
        ).hexdigest()
        return base64.urlsafe_b64encode(f"{payload}:{signature}".encode()).decode()

    def verify_access_token(self, token: str) -> UUID:
        try:
            decoded = base64.urlsafe_b64decode(token.encode()).decode()
            user_id, expires, signature = decoded.split(":")
        except Exception as exc:
            raise AppError("Invalid access token", status_code=401, code="invalid_access_token") from exc
        payload = f"{user_id}:{expires}"
        expected = hmac.new(
            self.settings.aes_encryption_key.encode(), payload.encode(), hashlib.sha256
        ).hexdigest()
        if not hmac.compare_digest(signature, expected) or int(expires) < int(datetime.now(timezone.utc).timestamp()):
            raise AppError("Invalid access token", status_code=401, code="invalid_access_token")
        return UUID(user_id)

    def create_refresh_token(self, user: User, *, family_id: UUID | None = None) -> tuple[str, RefreshToken]:
        raw = new_token()
        model = RefreshToken(
            user_id=user.id,
            tenant_id=user.tenant_id,
            token_hash=hash_token(raw),
            session_id=uuid4(),
            family_id=family_id or uuid4(),
            expires_at=datetime.now(timezone.utc)
            + timedelta(seconds=self.settings.refresh_token_ttl_seconds),
            created_at=datetime.now(timezone.utc),
        )
        self.db.add(model)
        self.db.flush()
        return raw, model

    def rotate_refresh_token(self, raw_token: str) -> tuple[User, str]:
        self.db.execute(text("SELECT set_config('app.auth_lookup', 'true', true)"))
        token_hash = hash_token(raw_token)
        model = self.db.scalar(select(RefreshToken).where(RefreshToken.token_hash == token_hash))
        if model is None:
            raise AppError("Invalid refresh token", status_code=401, code="invalid_refresh_token")
        set_app_context(self.db, tenant_id=model.tenant_id)
        now = datetime.now(timezone.utc)
        if model.revoked_at is not None:
            model.reused_at = now
            for sibling in self.db.scalars(
                select(RefreshToken).where(
                    RefreshToken.family_id == model.family_id,
                    RefreshToken.revoked_at.is_(None),
                )
            ):
                sibling.revoked_at = now
            self.db.flush()
            raise AppError("Refresh token reuse detected", status_code=401, code="refresh_reuse_detected")
        if model.expires_at < now:
            raise AppError("Refresh token expired", status_code=401, code="refresh_expired")
        user = self.db.get(User, model.user_id)
        if user is None or not user.is_active:
            raise AppError("Invalid refresh token", status_code=401, code="invalid_refresh_token")
        model.revoked_at = now
        new_raw, _ = self.create_refresh_token(user, family_id=model.family_id)
        self.db.flush()
        return user, new_raw

    def revoke(self, raw_token: str | None) -> RefreshToken | None:
        if not raw_token:
            return None
        self.db.execute(text("SELECT set_config('app.auth_lookup', 'true', true)"))
        model = self.db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw_token)))
        if model and model.revoked_at is None:
            set_app_context(self.db, tenant_id=model.tenant_id)
            model.revoked_at = datetime.now(timezone.utc)
            self.db.flush()
            return model
        return None

    def revoke_family(self, family_id: UUID) -> int:
        """Revoke every still-active refresh token in a session family.

        Internal-admin only (cross-tenant). Reads via the internal-admin SELECT
        policy, then sets each row's tenant context before the UPDATE so the
        tenant-isolation WITH CHECK still passes — write isolation is preserved.
        Returns the number of tokens revoked.
        """
        set_app_context(self.db, is_internal_admin=True)
        tokens = self.db.scalars(
            select(RefreshToken).where(
                RefreshToken.family_id == family_id,
                RefreshToken.revoked_at.is_(None),
            )
        ).all()
        now = datetime.now(timezone.utc)
        for token in tokens:
            set_app_context(self.db, tenant_id=token.tenant_id, is_internal_admin=True)
            token.revoked_at = now
        self.db.flush()
        return len(tokens)
