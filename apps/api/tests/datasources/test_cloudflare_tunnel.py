from dataclasses import dataclass
from uuid import uuid4

import pytest
from pydantic import ValidationError
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.datasources.connection import config_from_model
from app.datasources.models import TenantDatasource
from app.datasources.schemas import DatasourceCreate
from app.datasources.service import DatasourceService
from app.security.secrets import StoredSecret
from app.users.models import User


@dataclass
class FakeSecretProvider:
    """Records the last stored value; reveal returns it. Avoids needing an AES key."""

    stored: list = None  # type: ignore[assignment]

    def __post_init__(self) -> None:
        self.stored = []

    def store(self, tenant_id: str, name: str, value: str) -> StoredSecret:
        self.stored.append((name, value))
        return StoredSecret(encrypted_payload=f"enc::{value}")

    def reveal(self, secret: StoredSecret) -> str:
        return (secret.encrypted_payload or "").removeprefix("enc::")


def _seed_actor(db: Session, tenant_id) -> User:
    db.execute(
        text("INSERT INTO tenants (id, name, slug) VALUES (:id, 'CF Tenant', 'cf-tenant')"),
        {"id": tenant_id},
    )
    db.execute(text("SELECT set_config('app.tenant_id', :tid, true)"), {"tid": str(tenant_id)})
    actor_id = uuid4()
    db.execute(
        text(
            "INSERT INTO users (id, tenant_id, email, full_name, password_hash, is_tenant_admin)"
            " VALUES (:id, :tid, 'cf-admin@example.com', 'CF Admin', 'hash', true)"
        ),
        {"id": actor_id, "tid": tenant_id},
    )
    db.flush()
    return db.get(User, actor_id)


def test_create_cloudflare_tunnel_allocates_port_and_encrypts_token(db_session: Session, monkeypatch) -> None:
    provider = FakeSecretProvider()
    monkeypatch.setattr("app.datasources.service.get_secret_provider", lambda: provider)
    tenant_id = uuid4()
    actor = _seed_actor(db_session, tenant_id)

    payload = DatasourceCreate(
        name="MATECH tunnel",
        database_name="KETOAN2026",
        username="qtct_readonly",
        password="ReadOnlyPass123",
        port=1433,
        connection_type="cloudflare_tunnel",
        tunnel_hostname="sql-matech.tunnel.bcbode.com",
        tunnel_access_client_id="abc.access",
        tunnel_access_token_secret="super-secret-token",
    )
    result = DatasourceService(db_session).create(payload, actor, tenant_id)

    assert result.connection_type == "cloudflare_tunnel"
    assert result.tunnel_local_port is not None and result.tunnel_local_port >= 14330
    assert result.tunnel_hostname == "sql-matech.tunnel.bcbode.com"
    assert result.tunnel_access_client_id == "abc.access"
    assert result.has_tunnel_token is True
    # server_host mirrors the tunnel hostname so it stays meaningful in the UI.
    assert result.server_host == "sql-matech.tunnel.bcbode.com"
    # The token secret is stored encrypted, never echoed back.
    assert "super-secret-token" not in result.model_dump_json()
    assert ("MATECH tunnel:tunnel-token", "super-secret-token") in provider.stored


def test_config_from_model_overrides_endpoint_for_tunnel(monkeypatch) -> None:
    monkeypatch.setattr("app.datasources.connection.get_settings", lambda: _Settings("cf-access"))
    tunnel = TenantDatasource(
        server_host="sql-matech.tunnel.bcbode.com",
        port=1433,
        instance_name="SQLEXPRESS",
        database_name="KETOAN2026",
        username="qtct_readonly",
        encrypt_connection=True,
        trust_server_certificate=True,
        use_windows_auth=False,
        connection_type="cloudflare_tunnel",
        tunnel_local_port=14331,
    )
    cfg = config_from_model(tunnel, "pw")
    assert cfg.server_host == "cf-access"
    assert cfg.port == 14331
    assert cfg.instance_name is None  # instance discovery doesn't work over a tunnel

    direct = TenantDatasource(
        server_host="192.168.1.10",
        port=1433,
        instance_name="SQLEXPRESS",
        database_name="KETOAN2026",
        username="qtct_readonly",
        encrypt_connection=True,
        trust_server_certificate=False,
        use_windows_auth=False,
        connection_type="direct",
    )
    cfg2 = config_from_model(direct, "pw")
    assert cfg2.server_host == "192.168.1.10"
    assert cfg2.port == 1433
    assert cfg2.instance_name == "SQLEXPRESS"


@dataclass
class _Settings:
    cf_access_broker_host: str


def test_create_validator_rejects_incomplete_tunnel() -> None:
    with pytest.raises(ValidationError):
        DatasourceCreate(
            name="bad",
            database_name="KETOAN2026",
            username="u",
            password="p",
            connection_type="cloudflare_tunnel",
            # missing tunnel_hostname / client_id / token / port
        )
