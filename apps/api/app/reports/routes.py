from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.core.csrf import verify_csrf
from app.core.errors import AppError
from app.db.context import set_app_context
from app.db.session import get_db
from app.rbac.service import RbacService
from app.reports.grid_service import ReportGridService
from app.reports.handlers.params import PeriodRange
from app.reports.runner import ReportRunnerService, list_handler_specs
from app.reports.schemas import (
    GridCellOut,
    GridSaveRequest,
    HandlerSpecOut,
    ReportCreate,
    ReportDefinition,
    ReportPermissionGrant,
    ReportRead,
    ReportRunOut,
    ReportUpdate,
    SupplementalDataRead,
    SupplementalDataUpsert,
)
from app.reports.service import ReportCatalogService, ReportSupplementalDataService
from app.users.models import User

router = APIRouter(tags=["reports"])

_BUILDER_VIEW = "report_builder.view"


def _get_supp_tid(
    tenant_id: Annotated[UUID | None, Query()] = None,
    actor: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UUID:
    if actor.tenant_id is not None:
        return actor.tenant_id
    if actor.is_internal_admin and tenant_id is not None:
        set_app_context(db, user_id=actor.id, tenant_id=tenant_id, is_internal_admin=True)
        return tenant_id
    raise AppError("Tenant context required", status_code=400, code="tenant_context_required")


def _check_builder_view(db: Session, actor: User) -> None:
    if not RbacService(db).has_permission(actor, _BUILDER_VIEW):
        raise AppError("Forbidden", status_code=403, code="forbidden")


# Declared before GET /{report_id} so the literal path is matched first.
@router.get("/handlers", response_model=list[HandlerSpecOut])
def list_report_handlers(db: Session = Depends(get_db), actor: User = Depends(get_current_user)):
    _check_builder_view(db, actor)
    return list_handler_specs()


@router.get("/{report_key}/run", response_model=ReportRunOut)
def run_report(
    report_key: str,
    start_year: Annotated[int, Query()],
    start_month: Annotated[int, Query(ge=1, le=12)],
    end_year: Annotated[int, Query()],
    end_month: Annotated[int, Query(ge=1, le=12)],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_supp_tid),
) -> ReportRunOut:
    period_range = PeriodRange(start_year, start_month, end_year, end_month)
    return ReportRunnerService(db).run(report_key, period_range, actor, tid)


@router.get("/{report_key}/grid", response_model=list[GridCellOut])
def get_report_grid(
    report_key: str,
    start_year: Annotated[int, Query()],
    start_month: Annotated[int, Query(ge=1, le=12)],
    end_year: Annotated[int, Query()],
    end_month: Annotated[int, Query(ge=1, le=12)],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_supp_tid),
) -> list[GridCellOut]:
    _check_builder_view(db, actor)
    period_range = PeriodRange(start_year, start_month, end_year, end_month)
    cells = ReportGridService(db).list_cells(report_key, tid, period_range)
    return [GridCellOut.model_validate(c) for c in cells]


@router.put("/{report_key}/grid", status_code=204, dependencies=[Depends(verify_csrf)])
def save_report_grid(
    report_key: str,
    payload: GridSaveRequest,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_supp_tid),
) -> None:
    ReportGridService(db).save_cells(report_key, payload, actor, tid)
    db.commit()


@router.get("", response_model=list[ReportRead])
def list_reports(db: Session = Depends(get_db), actor: User = Depends(get_current_user)):
    return ReportCatalogService(db).list_authorized(actor)


@router.post("", response_model=ReportRead, status_code=201, dependencies=[Depends(verify_csrf)])
def create_report(
    payload: ReportCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
) -> ReportRead:
    report = ReportCatalogService(db).create_template(payload, actor)
    db.commit()
    return ReportRead.model_validate(report)


@router.get("/{report_id}", response_model=ReportDefinition)
def get_report(report_id: UUID, db: Session = Depends(get_db), actor: User = Depends(get_current_user)):
    result = ReportCatalogService(db).get_definition(report_id, actor)
    db.commit()
    return result


@router.put("/{report_id}", response_model=ReportRead, dependencies=[Depends(verify_csrf)])
def update_report(
    report_id: UUID,
    payload: ReportUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
) -> ReportRead:
    report = ReportCatalogService(db).update_template(report_id, payload, actor)
    db.commit()
    return ReportRead.model_validate(report)


@router.delete("/{report_id}", status_code=204, dependencies=[Depends(verify_csrf)])
def delete_report(
    report_id: UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
) -> None:
    ReportCatalogService(db).delete_template(report_id, actor)
    db.commit()


@router.post("/{report_id}/permissions", status_code=204, dependencies=[Depends(verify_csrf)])
def grant_report_permission(
    report_id: UUID,
    payload: ReportPermissionGrant,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
) -> None:
    ReportCatalogService(db).grant_permission(report_id, payload, actor)
    db.commit()


@router.delete("/permissions/{permission_id}", status_code=204, dependencies=[Depends(verify_csrf)])
def revoke_report_permission(
    permission_id: UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
) -> None:
    ReportCatalogService(db).revoke_permission(permission_id, actor)
    db.commit()


@router.get("/{report_key}/supplemental", response_model=list[SupplementalDataRead])
def list_supplemental_data(
    report_key: str,
    period: str | None = Query(default=None),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_supp_tid),
):
    return ReportSupplementalDataService(db).list_entries(report_key, actor, period, tid)


@router.put("/{report_key}/supplemental", response_model=SupplementalDataRead, dependencies=[Depends(verify_csrf)])
def upsert_supplemental_data(
    report_key: str,
    payload: SupplementalDataUpsert,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_supp_tid),
):
    result = ReportSupplementalDataService(db).upsert(report_key, payload, actor, tid)
    db.commit()
    return result


@router.delete("/supplemental/{entry_id}", status_code=204, dependencies=[Depends(verify_csrf)])
def delete_supplemental_data(
    entry_id: UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
) -> None:
    ReportSupplementalDataService(db).delete(entry_id, actor)
    db.commit()
