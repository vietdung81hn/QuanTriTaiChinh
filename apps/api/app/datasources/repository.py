from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.datasources.models import TenantDatasource


class DatasourceRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_for_tenant(self, tenant_id: UUID) -> list[TenantDatasource]:
        return list(
            self.db.scalars(
                select(TenantDatasource).where(TenantDatasource.tenant_id == tenant_id).order_by(TenantDatasource.name)
            )
        )

    def get_for_tenant(self, datasource_id: UUID, tenant_id: UUID) -> TenantDatasource | None:
        return self.db.scalar(
            select(TenantDatasource).where(
                TenantDatasource.id == datasource_id,
                TenantDatasource.tenant_id == tenant_id,
            )
        )

    def add(self, datasource: TenantDatasource) -> TenantDatasource:
        self.db.add(datasource)
        self.db.flush()
        return datasource

