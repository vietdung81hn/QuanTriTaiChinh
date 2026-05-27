from sqlalchemy import select
from sqlalchemy.orm import Session

from app.tenants.models import Tenant


class TenantRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list(self) -> list[Tenant]:
        return list(self.db.scalars(select(Tenant).order_by(Tenant.name)))

    def add(self, tenant: Tenant) -> Tenant:
        self.db.add(tenant)
        self.db.flush()
        return tenant

