from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.reports.models import ReportTemplate


class ReportRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_visible(self, tenant_id: UUID | None) -> list[ReportTemplate]:
        return list(
            self.db.scalars(
                select(ReportTemplate)
                .where(
                    ReportTemplate.is_active.is_(True),
                    or_(ReportTemplate.scope == "global", ReportTemplate.tenant_id == tenant_id),
                )
                .order_by(ReportTemplate.name)
            )
        )

    def get_visible(self, report_id: UUID, tenant_id: UUID | None) -> ReportTemplate | None:
        return self.db.scalar(
            select(ReportTemplate).where(
                ReportTemplate.id == report_id,
                ReportTemplate.is_active.is_(True),
                or_(ReportTemplate.scope == "global", ReportTemplate.tenant_id == tenant_id),
            )
        )

    def get_by_key(self, key: str, tenant_id: UUID | None) -> ReportTemplate | None:
        return self.db.scalar(
            select(ReportTemplate).where(
                ReportTemplate.key == key,
                ReportTemplate.is_active.is_(True),
                or_(ReportTemplate.scope == "global", ReportTemplate.tenant_id == tenant_id),
            )
        )

