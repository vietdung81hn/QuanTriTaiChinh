from app.security.redaction import redact_mapping


def test_api_key_and_secrets_are_redacted():
    out = redact_mapping({"api_key": "sk-secret", "provider": "openai", "base_url": "http://x"})
    assert out["api_key"] == "***redacted***"
    assert out["provider"] == "openai"  # non-secret preserved
