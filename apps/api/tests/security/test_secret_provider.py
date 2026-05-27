import base64

from app.security.secrets import LocalAesGcmSecretProvider


def test_local_aes_gcm_secret_provider_round_trips_without_plaintext_payload() -> None:
    key = base64.urlsafe_b64encode(b"0" * 32).decode().rstrip("=")
    provider = LocalAesGcmSecretProvider(key)

    stored = provider.store("tenant-id", "datasource", "DatasourcePassword123")

    assert stored.secret_ref is None
    assert stored.encrypted_payload is not None
    assert "DatasourcePassword123" not in stored.encrypted_payload
    assert provider.reveal(stored) == "DatasourcePassword123"
