from functools import lru_cache
from typing import Literal

from pydantic import AnyHttpUrl, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    database_url: str = Field(default="postgresql+psycopg://qtct_app:qtct@localhost:5432/qtct")
    cors_origins: list[AnyHttpUrl] | list[str] = Field(default_factory=lambda: ["http://localhost:5173"])

    access_cookie_name: str = "qtct_access"
    refresh_cookie_name: str = "qtct_refresh"
    csrf_cookie_name: str = "qtct_csrf"
    cookie_secure: bool = False
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    access_token_ttl_seconds: int = 30 * 60
    refresh_token_ttl_seconds: int = 30 * 24 * 60 * 60

    redis_url: str | None = None

    # SQLAlchemy connection pool, sized per worker process. Total Postgres
    # connections used = (gunicorn workers) × (db_pool_size + db_max_overflow),
    # plus the cf-access broker and any admin sessions. Keep that sum under
    # Postgres `max_connections` (the prod compose sets it to 200).
    db_pool_size: int = 10
    db_max_overflow: int = 10
    db_pool_timeout: int = 10

    secret_provider_mode: Literal["local-aes-gcm", "external"] = "local-aes-gcm"
    aes_encryption_key: str = ""

    # Host of the cf-access broker that runs `cloudflared access tcp` listeners for
    # cloudflare_tunnel datasources. The backend connects to <host>:<tunnel_local_port>.
    cf_access_broker_host: str = "cf-access"

    email_delivery_mode: Literal["console", "smtp"] = "console"
    email_smtp_host: str = "localhost"
    email_smtp_port: int = 1025
    email_smtp_username: str = ""
    email_smtp_password: str = ""
    email_from: str = "no-reply@example.com"
    otp_ttl_seconds: int = 5 * 60
    otp_max_attempts: int = 3

    rate_limit_auth_per_minute: int = 5
    rate_limit_otp_per_minute: int = 5
    rate_limit_refresh_per_minute: int = 10

    # Dev only — set SKIP_MFA_FOR_DEV=true in .env to bypass OTP at login.
    # Never set in production.
    skip_mfa_for_dev: bool = False

    # AI financial assistant. Provider API keys are stored per-tenant (BYOK),
    # never in env. These only bound the tool-calling loop and request timeout.
    ai_max_tool_iterations: int = 5
    ai_request_timeout_seconds: int = 90
    ai_provider_retry_attempts: int = 1
    ai_history_retention_days: int = 90

    # Operational error logs (admin console). Auto-cleaned by a background loop.
    error_log_retention_days: int = 90


@lru_cache
def get_settings() -> Settings:
    return Settings()
