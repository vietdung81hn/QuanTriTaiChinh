from app.security.redaction import redact_connection_string, redact_mapping


def test_redacts_connection_string_password() -> None:
    value = "SERVER=host;UID=user;PWD=secret;DATABASE=db"
    assert "secret" not in redact_connection_string(value)


def test_redacts_secret_keys() -> None:
    payload = redact_mapping({"password": "secret", "safe": "value", "nested": {"token": "raw"}})
    assert payload["password"] == "***redacted***"
    assert payload["safe"] == "value"
    assert payload["nested"]["token"] == "***redacted***"

