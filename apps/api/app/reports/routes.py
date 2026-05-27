from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.core.csrf import verify_csrf
from app.core.errors import AppError
from app.db.context import set_app_context
from app.db.session import get_db
from app.reports.schemas import ReportDefinition, ReportPermissionGrant, ReportRead, SupplementalDataRead, SupplementalDataUpsert
from app.reports.service import ReportCatalogService, ReportSupplementalDataService
from app.users.models import User

router = APIRouter(tags=["reports"])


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


@router.get("", response_model=list[ReportRead])
def list_reports(db: Session = Depends(get_db), actor: User = Depends(get_current_user)):
    return ReportCatalogService(db).list_authorized(actor)


@router.get("/{report_id}", response_model=ReportDefinition)
def get_report(report_id: UUID, db: Session = Depends(get_db), actor: User = Depends(get_current_user)):
    result = ReportCatalogService(db).get_definition(report_id, actor)
    db.commit()
    return result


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
