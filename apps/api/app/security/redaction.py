from __future__ import annotations

import re
from collections.abc import Mapping
from typing import Any


SECRET_KEYS = {
    "password",
    "pwd",
    "token",
    "refresh_token",
    "access_token",
    "connection_string",
    "secret",
    "secret_ref",
    "otp",
    "code",
    "api_key",
}

CONNECTION_PASSWORD_RE = re.compile(r"(?i)(password|pwd)\s*=\s*([^;]+)")

# Free-text secret patterns for redacting log messages / tracebacks, e.g.
# "password='x'", "token: abc", "api_key=xyz". Captures the key + assignment op.
TEXT_SECRET_RE = re.compile(
    r"(?i)\b(password|pwd|token|secret|api[_-]?key)\b(\s*[=:]\s*)(\S+)"
)


def mask_secret(value: Any) -> str:
    if value in (None, ""):
        return ""
    return "***redacted***"


def redact_connection_string(value: str) -> str:
    return CONNECTION_PASSWORD_RE.sub(r"\1=***redacted***", value)


def redact_text(value: str | None) -> str:
    """Redact secrets from free-form text (log messages, tracebacks).

    Strips connection-string passwords plus inline ``key=value`` / ``key: value``
    secrets so error logs never persist credentials or tokens.
    """
    if not value:
        return ""
    redacted = CONNECTION_PASSWORD_RE.sub(r"\1=***redacted***", value)
    return TEXT_SECRET_RE.sub(r"\1\2***redacted***", redacted)


def redact_value(key: str, value: Any) -> Any:
    lowered = key.lower()
    if any(part in lowered for part in SECRET_KEYS):
        return mask_secret(value)
    if isinstance(value, str) and ("password=" in value.lower() or "pwd=" in value.lower()):
        return redact_connection_string(value)
    return value


def redact_mapping(payload: Mapping[str, Any] | None) -> dict[str, Any]:
    if not payload:
        return {}
    redacted: dict[str, Any] = {}
    for key, value in payload.items():
        if isinstance(value, Mapping):
            redacted[key] = redact_mapping(value)
        elif isinstance(value, list):
            redacted[key] = [redact_mapping(v) if isinstance(v, Mapping) else v for v in value]
        else:
            redacted[key] = redact_value(key, value)
    return redacted

