from __future__ import annotations

from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.audit import hooks as audit_hooks
from app.auth.dependencies import get_current_user
from app.core.errors import AppError
from app.datasources.connection import get_sqlserver_conn
from app.db.context import set_app_context
from app.db.session import get_db
from app.financial_statements import service
from app.financial_statements.schemas import (
    FinancialStatementCatalog,
    FinancialStatementCode,
    FinancialStatementFilters,
    FinancialStatementReport,
)
from app.rbac.service import RbacService
from app.users.models import User

router = APIRouter(tags=["financial-statements"])

_VIEW_PERM = "financial_statements.view"


def _get_tid(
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


def _check_permission(db: Session, actor: User) -> None:
    if not RbacService(db).has_permission(actor, _VIEW_PERM):
        raise AppError("Forbidden", status_code=403, code="forbidden")


def _audit(db: Session, actor: User, endpoint: str, tid: UUID) -> None:
    audit_hooks.write_foundation_event(
        db,
        "report_viewed",
        tenant_id=tid,
        actor_user_id=actor.id,
        target_type="financial_statement",
        metadata={"endpoint": endpoint},
    )


@router.get("/catalog", response_model=FinancialStatementCatalog)
def get_catalog(
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> FinancialStatementCatalog:
    _check_permission(db, actor)
    with get_sqlserver_conn(db, tid) as conn:
        result = service.get_catalog(conn)
    _audit(db, actor, "catalog", tid)
    db.commit()
    return result


@router.get("/{report_code}", response_model=FinancialStatementReport)
def run_report(
    report_code: FinancialStatementCode,
    year: int = Query(..., ge=1900, le=9999),
    from_date: date | None = Query(None),
    to_date: date | None = Query(None),
    branch_id: UUID | None = Query(None),
    include_dependent_branch: bool = Query(False),
    is_similar_branch: bool = Query(False),
    is_working_with_management_book: bool = Query(False),
    is_balance_both_side: bool = Query(True),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> FinancialStatementReport:
    _check_permission(db, actor)
    filters = FinancialStatementFilters(
        tenant_id=tid,
        year=year,
        from_date=from_date,
        to_date=to_date,
        branch_id=branch_id,
        include_dependent_branch=include_dependent_branch,
        is_similar_branch=is_similar_branch,
        is_working_with_management_book=is_working_with_management_book,
        is_balance_both_side=is_balance_both_side,
    )
    with get_sqlserver_conn(db, tid) as conn:
        result = service.run_report(conn, report_code, filters)
    _audit(db, actor, report_code.value, tid)
    db.commit()
    return result

