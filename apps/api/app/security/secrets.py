from __future__ import annotations

import base64
import os
from dataclasses import dataclass

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.core.config import get_settings
from app.core.errors import AppError


@dataclass(frozen=True)
class StoredSecret:
    secret_ref: str | None = None
    encrypted_payload: str | None = None


class SecretProvider:
    def store(self, tenant_id: str, name: str, value: str) -> StoredSecret:
        raise NotImplementedError

    def reveal(self, secret: StoredSecret) -> str:
        raise NotImplementedError


class LocalAesGcmSecretProvider(SecretProvider):
    def __init__(self, key: str) -> None:
        if not key:
            raise AppError("AES_ENCRYPTION_KEY is required", code="secret_key_missing")
        try:
            raw = base64.urlsafe_b64decode(key + "=" * (-len(key) % 4))
        except Exception as exc:  # pragma: no cover - defensive
            raise AppError("AES_ENCRYPTION_KEY must be base64-url encoded", code="secret_key_invalid") from exc
        if len(raw) != 32:
            raise AppError("AES_ENCRYPTION_KEY must decode to 32 bytes", code="secret_key_invalid")
        self._aes = AESGCM(raw)

    def store(self, tenant_id: str, name: str, value: str) -> StoredSecret:
        nonce = os.urandom(12)
        ciphertext = self._aes.encrypt(nonce, value.encode(), None)
        payload = base64.urlsafe_b64encode(nonce + ciphertext).decode()
        return StoredSecret(encrypted_payload=payload)

    def reveal(self, secret: StoredSecret) -> str:
        if not secret.encrypted_payload:
            raise AppError("Encrypted secret payload is missing", code="secret_missing")
        raw = base64.urlsafe_b64decode(secret.encrypted_payload.encode())
        nonce, ciphertext = raw[:12], raw[12:]
        return self._aes.decrypt(nonce, ciphertext, None).decode()


def get_secret_provider() -> SecretProvider:
    settings = get_settings()
    if settings.secret_provider_mode == "local-aes-gcm":
        return LocalAesGcmSecretProvider(settings.aes_encryption_key)
    raise AppError("External Secret Manager/KMS provider is not configured", code="secret_provider_missing")
