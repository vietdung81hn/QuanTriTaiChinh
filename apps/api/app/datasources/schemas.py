from uuid import UUID

from pydantic import BaseModel, Field, model_validator


class DatasourceCreate(BaseModel):
    name: str
    server_host: str
    port: int | None = None
    instance_name: str | None = None
    database_name: str
    username: str = ""
    password: str = ""
    use_windows_auth: bool = False
    encrypt_connection: bool = True
    trust_server_certificate: bool = False

    @model_validator(mode="after")
    def check_credentials(self) -> "DatasourceCreate":
        if not self.use_windows_auth and not self.password:
            raise ValueError("password is required for SQL Server authentication")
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
