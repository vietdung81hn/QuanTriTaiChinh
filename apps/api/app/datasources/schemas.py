from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, model_validator

ConnectionType = Literal["direct", "cloudflare_tunnel"]


class DatasourceCreate(BaseModel):
    name: str
    server_host: str = ""
    port: int | None = None
    instance_name: str | None = None
    database_name: str
    username: str = ""
    password: str = ""
    use_windows_auth: bool = False
    encrypt_connection: bool = True
    trust_server_certificate: bool = False
    connection_type: ConnectionType = "direct"
    tunnel_hostname: str | None = None
    tunnel_access_client_id: str | None = None
    tunnel_access_token_secret: str | None = None

    @model_validator(mode="after")
    def check_credentials(self) -> "DatasourceCreate":
        if not self.use_windows_auth and not self.password:
            raise ValueError("password is required for SQL Server authentication")
        if self.connection_type == "cloudflare_tunnel":
            missing = [
                field
                for field, value in (
                    ("tunnel_hostname", self.tunnel_hostname),
                    ("tunnel_access_client_id", self.tunnel_access_client_id),
                    ("tunnel_access_token_secret", self.tunnel_access_token_secret),
                    ("port", self.port),
                )
                if not value
            ]
            if missing:
                raise ValueError(f"cloudflare_tunnel requires: {', '.join(missing)}")
        elif not self.server_host:
            raise ValueError("server_host is required for a direct connection")
        return self


class DatasourceUpdate(BaseModel):
    name: str | None = None
    server_host: str | None = None
    port: int | None = None
    instance_name: str | None = None
    database_name: str | None = None
    username: str | None = None
    password: str | None = Field(default=None, min_length=1)
    use_windows_auth: bool | None = None
    encrypt_connection: bool | None = None
    trust_server_certificate: bool | None = None
    is_active: bool | None = None
    connection_type: ConnectionType | None = None
    tunnel_hostname: str | None = None
    tunnel_access_client_id: str | None = None
    tunnel_access_token_secret: str | None = Field(default=None, min_length=1)


class DatasourceRead(BaseModel):
    id: UUID
    tenant_id: UUID
    name: str
    server_host: str
    port: int | None
    instance_name: str | None
    database_name: str
    username: str
    use_windows_auth: bool
    encrypt_connection: bool
    trust_server_certificate: bool
    is_active: bool
    has_secret: bool
    connection_type: ConnectionType
    tunnel_hostname: str | None
    tunnel_local_port: int | None
    tunnel_access_client_id: str | None
    has_tunnel_token: bool


class DatasourceTestParams(BaseModel):
    server_host: str
    port: int | None = None
    instance_name: str | None = None
    database_name: str
    username: str = ""
    password: str = ""
    use_windows_auth: bool = False
    encrypt_connection: bool = True
    trust_server_certificate: bool = False


class ConnectionTestResult(BaseModel):
    ok: bool
    message: str
