from __future__ import annotations

from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.rbac.service import RbacService
from app.reports.authorization import ReportAuthorizationService
from app.reports.handlers.params import PeriodRange
from app.reports.models import ReportGridCell
from app.reports.repository import ReportRepository
from app.reports.schemas import GridSaveRequest
from app.users.models import User

_EDIT_PERMISSION = "report_builder.edit"


def _period_expr():
    return ReportGridCell.year * 100 + ReportGridCell.month


class ReportGridService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = ReportRepository(db)
        self.authz = ReportAuthorizationService(db)

    def _require_report_access(self, report_key: str, user: User, tid: UUID) -> None:
        if user.is_internal_admin:
            return
        report = self.repo.get_by_key(report_key, tid)
        if report is None or not self.authz.can_view(user, report):
            raise AppError("Report not found", status_code=404, code="report_not_found")

    def list_cells(self, report_key: str, tid: UUID, period_range: PeriodRange) -> list[ReportGridCell]:
        start_pk = period_range.start_year * 100 + period_range.start_month
        end_pk = period_range.end_year * 100 + period_range.end_month
        return list(
            self.db.scalars(
                select(ReportGridCell)
                .where(
                    ReportGridCell.tenant_id == tid,
                    ReportGridCell.report_key == report_key,
                    _period_expr().between(start_pk, end_pk),
                )
                .order_by(ReportGridCell.row_key, ReportGridCell.year, ReportGridCell.month)
            )
        )

    def save_cells(self, report_key: str, payload: GridSaveRequest, user: User, tid: UUID) -> None:
        self._require_report_access(report_key, user, tid)
        if not RbacService(self.db).has_permission(user, _EDIT_PERMISSION):
            raise AppError("Forbidden", status_code=403, code="forbidden")

        start_pk = payload.start_year * 100 + payload.start_month
        end_pk = payload.end_year * 100 + payload.end_month

        # Range-scoped replace (mirrors the forecast PUT): clear the window, re-insert.
        self.db.execute(
            delete(ReportGridCell).where(
                ReportGridCell.tenant_id == tid,
                ReportGridCell.report_key == report_key,
                _period_expr().between(start_pk, end_pk),
            )
        )
        for cell in payload.cells:
            pk = cell.year * 100 + cell.month
            if not (start_pk <= pk <= end_pk):
                continue
            self.db.add(
                ReportGridCell(
                    tenant_id=tid,
                    report_key=report_key,
                    row_key=cell.row_key,
                    year=cell.year,
                    month=cell.month,
                    value=cell.value,
                    formula=cell.formula,
                    created_by=user.id,
                    updated_by=user.id,
                )
            )
        self.db.flush()
