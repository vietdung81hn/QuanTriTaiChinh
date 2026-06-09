from uuid import UUID

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.audit import hooks as audit_hooks
from app.core.errors import AppError
from app.datasources.connection import config_from_model
from app.datasources.models import TenantDatasource
from app.datasources.repository import DatasourceRepository
from app.datasources.schemas import ConnectionTestResult, DatasourceCreate, DatasourceRead, DatasourceTestParams, DatasourceUpdate
from app.datasources.sqlserver import SqlServerConnectionConfig, test_connection
from app.security.secrets import StoredSecret, get_secret_provider
from app.users.models import User


def to_read(model: TenantDatasource) -> DatasourceRead:
    return DatasourceRead(
        id=model.id,
        tenant_id=model.tenant_id,
        name=model.name,
        server_host=model.server_host,
        port=model.port,
        instance_name=model.instance_name,
        database_name=model.database_name,
        username=model.username,
        use_windows_auth=model.use_windows_auth,
        encrypt_connection=model.encrypt_connection,
        trust_server_certificate=model.trust_server_certificate,
        is_active=model.is_active,
        has_secret=bool(model.secret_ref or model.encrypted_payload),
        connection_type=model.connection_type,
        tunnel_hostname=model.tunnel_hostname,
        tunnel_local_port=model.tunnel_local_port,
        tunnel_access_client_id=model.tunnel_access_client_id,
        has_tunnel_token=bool(model.tunnel_token_encrypted),
    )


class DatasourceService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = DatasourceRepository(db)

    def list(self, tenant_id: UUID) -> list[DatasourceRead]:
        return [to_read(item) for item in self.repo.list_for_tenant(tenant_id)]

    def _allocate_tunnel_port(self) -> int:
        # Sequence avoids a cross-tenant read to find a free port (RLS-safe).
        return int(self.db.execute(text("SELECT nextval('tunnel_local_port_seq')")).scalar_one())

    def create(self, payload: DatasourceCreate, actor: User, tenant_id: UUID) -> DatasourceRead:
        secret_ref = encrypted_payload = None
        if not payload.use_windows_auth:
            stored = get_secret_provider().store(str(tenant_id), payload.name, payload.password)
            secret_ref = stored.secret_ref
            encrypted_payload = stored.encrypted_payload

        is_tunnel = payload.connection_type == "cloudflare_tunnel"
        tunnel_local_port = self._allocate_tunnel_port() if is_tunnel else None
        tunnel_token_encrypted = None
        if is_tunnel:
            tunnel_token_encrypted = get_secret_provider().store(
                str(tenant_id), f"{payload.name}:tunnel-token", payload.tunnel_access_token_secret
            ).encrypted_payload
        # For a tunnel datasource the real endpoint is the broker; store the hostname in
        # server_host so it stays human-meaningful (and satisfies the NOT NULL column).
        server_host = payload.tunnel_hostname if is_tunnel else payload.server_host

        model = self.repo.add(
            TenantDatasource(
                tenant_id=tenant_id,
                name=payload.name,
                server_host=server_host,
                port=payload.port,
                instance_name=payload.instance_name,
                database_name=payload.database_name,
                username=payload.username,
                secret_ref=secret_ref,
                encrypted_payload=encrypted_payload,
                use_windows_auth=payload.use_windows_auth,
                encrypt_connection=payload.encrypt_connection,
                trust_server_certificate=payload.trust_server_certificate,
                connection_type=payload.connection_type,
                tunnel_hostname=payload.tunnel_hostname if is_tunnel else None,
                tunnel_local_port=tunnel_local_port,
                tunnel_access_client_id=payload.tunnel_access_client_id if is_tunnel else None,
                tunnel_token_encrypted=tunnel_token_encrypted,
            )
        )
        audit_hooks.datasource_created(
            self.db,
            tenant_id=tenant_id,
            actor_user_id=actor.id,
            target_id=model.id,
            metadata={"name": model.name, "server_host": model.server_host},
        )
        return to_read(model)

    def test(self, datasource_id: UUID, actor: User, tenant_id: UUID) -> ConnectionTestResult:
        model = self.repo.get_for_tenant(datasource_id, tenant_id)
        if model is None:
            raise AppError("Datasource not found", status_code=404, code="datasource_not_found")
        password = ""
        if not model.use_windows_auth:
            password = get_secret_provider().reveal(
                StoredSecret(secret_ref=model.secret_ref, encrypted_payload=model.encrypted_payload)
            )
        config = config_from_model(model, password)
        try:
            test_connection(config)
        except AppError:
            audit_hooks.connection_tested(
                self.db, tenant_id=tenant_id, actor_user_id=actor.id, target_id=model.id, ok=False,
            )
            raise
        audit_hooks.connection_tested(
            self.db, tenant_id=tenant_id, actor_user_id=actor.id, target_id=model.id, ok=True,
        )
        return ConnectionTestResult(ok=True, message="Connection succeeded")

    def test_params(self, params: DatasourceTestParams, _actor: User, _tenant_id: UUID) -> ConnectionTestResult:
        config = SqlServerConnectionConfig(
            server_host=params.server_host,
            port=params.port,
            instance_name=params.instance_name,
            database_name=params.database_name,
            username=params.username,
            password=params.password,
            use_windows_auth=params.use_windows_auth,
            encrypt_connection=params.encrypt_connection,
            trust_server_certificate=params.trust_server_certificate,
        )
        test_connection(config)
        return ConnectionTestResult(ok=True, message="Connection succeeded")

    def update(self, datasource_id: UUID, payload: DatasourceUpdate, actor: User, tenant_id: UUID) -> DatasourceRead:
        model = self.repo.get_for_tenant(datasource_id, tenant_id)
        if model is None:
            raise AppError("Datasource not found", status_code=404, code="datasource_not_found")
        changes = payload.model_dump(exclude_unset=True)
        password = changes.pop("password", None)
        token_secret = changes.pop("tunnel_access_token_secret", None)
        for key, value in changes.items():
            setattr(model, key, value)
        if password is not None:
            stored = get_secret_provider().store(str(tenant_id), model.name, password)
            model.secret_ref = stored.secret_ref
            model.encrypted_payload = stored.encrypted_payload
        if token_secret is not None:
            model.tunnel_token_encrypted = get_secret_provider().store(
                str(tenant_id), f"{model.name}:tunnel-token", token_secret
            ).encrypted_payload
        if model.connection_type == "cloudflare_tunnel":
            # Keep server_host meaningful and ensure a broker port is allocated.
            if model.tunnel_hostname:
                model.server_host = model.tunnel_hostname
            if model.tunnel_local_port is None:
                model.tunnel_local_port = self._allocate_tunnel_port()
        audit_hooks.datasource_updated(
            self.db,
            tenant_id=tenant_id,
            actor_user_id=actor.id,
            target_id=model.id,
            metadata={
                "fields": sorted(
                    [
                        *changes.keys(),
                        *(["password"] if password is not None else []),
                        *(["tunnel_access_token_secret"] if token_secret is not None else []),
                    ]
                )
            },
        )
        self.db.flush()
        return to_read(model)

    def activate(self, datasource_id: UUID, actor: User, tenant_id: UUID) -> DatasourceRead:
        target = self.repo.get_for_tenant(datasource_id, tenant_id)
        if target is None:
            raise AppError("Datasource not found", status_code=404, code="datasource_not_found")
        # Exactly one datasource is active per tenant: activate this one, deactivate the rest.
        # Report dataset handlers always use the single active datasource (see connection.py).
        for ds in self.repo.list_for_tenant(tenant_id):
            ds.is_active = ds.id == datasource_id
        audit_hooks.datasource_updated(
            self.db,
            tenant_id=tenant_id,
            actor_user_id=actor.id,
            target_id=target.id,
            metadata={"fields": ["is_active"], "activated": True},
        )
        self.db.flush()
        return to_read(target)

    def delete(self, datasource_id: UUID, actor: User, tenant_id: UUID) -> None:
        model = self.repo.get_for_tenant(datasource_id, tenant_id)
        if model is None:
            raise AppError("Datasource not found", status_code=404, code="datasource_not_found")
        target_id = model.id
        self.db.delete(model)
        audit_hooks.datasource_deleted(
            self.db, tenant_id=tenant_id, actor_user_id=actor.id, target_id=target_id,
        )
        self.db.flush()
