from __future__ import annotations

import calendar
from datetime import date
from decimal import Decimal
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.audit import hooks as audit_hooks
from app.auth.dependencies import get_current_user
from app.core.errors import AppError
from app.datasources.connection import get_sqlserver_conn
from app.db.context import set_app_context
from app.db.session import get_db
from app.financial_statements import condensed_bs as condensed_mod
from app.financial_statements import ratios as ratios_mod
from app.financial_statements import service
from app.financial_statements.models import (
    FinancialStatementHiddenRow,
    FinancialStatementRatioInput,
)
from app.financial_statements.schemas import (
    FinancialStatementCatalog,
    FinancialStatementCode,
    FinancialStatementFilters,
    FinancialStatementReport,
    CondensedBsCatalog,
    CondensedBsLine,
    CondensedBsPeriodOut,
    CondensedBsValue,
    HiddenRowsIn,
    HiddenRowsOut,
    RatioCatalog,
    RatioDef,
    RatioInputsIn,
    RatioInputsOut,
    RatioPeriodOut,
)
from app.rbac.service import RbacService
from app.users.models import User

router = APIRouter(tags=["financial-statements"])

_VIEW_PERM = "financial_statements.view"
_MANAGE_PERM = "financial_statements.manage_hidden_rows"
_EDIT_INPUTS_PERM = "financial_statements.edit_ratio_inputs"


def _period_range(year: int, period_key: str) -> tuple[date, date, int]:
    """Resolve a ratio period key to (from_date, to_date, day_count).

    Day count matches the Excel sheet: monthly columns use 30, annual uses 365.
    """
    if period_key == "annual":
        return date(year, 1, 1), date(year, 12, 31), 365
    if len(period_key) == 3 and period_key[0] == "m" and period_key[1:].isdigit():
        month = int(period_key[1:])
        if 1 <= month <= 12:
            last_day = calendar.monthrange(year, month)[1]
            return date(year, month, 1), date(year, month, last_day), 30
    raise AppError("Invalid period", status_code=400, code="invalid_period")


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


def _check_permission(db: Session, actor: User, permission_key: str = _VIEW_PERM) -> None:
    if not RbacService(db).has_permission(actor, permission_key):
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


@router.get("/ratios/catalog", response_model=RatioCatalog)
def get_ratio_catalog(
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> RatioCatalog:
    _check_permission(db, actor)
    return RatioCatalog(items=[RatioDef(**item) for item in ratios_mod.RATIO_DEFS])


@router.get("/ratios/period", response_model=RatioPeriodOut)
def get_ratio_period(
    year: int = Query(..., ge=1900, le=9999),
    period: str = Query(...),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> RatioPeriodOut:
    _check_permission(db, actor)
    from_date, to_date, days = _period_range(year, period)

    manual_rows = db.execute(
        select(FinancialStatementRatioInput.metric_key, FinancialStatementRatioInput.value)
        .where(FinancialStatementRatioInput.tenant_id == tid)
        .where(FinancialStatementRatioInput.year == year)
        .where(FinancialStatementRatioInput.period_key == period)
    ).all()
    manual = {metric: value for metric, value in manual_rows}

    common = dict(tenant_id=tid, year=year, from_date=from_date, to_date=to_date)
    with get_sqlserver_conn(db, tid) as conn:
        b01a = service.run_report(conn, FinancialStatementCode.B01A_DNN, FinancialStatementFilters(**common))
        b02 = service.run_report(conn, FinancialStatementCode.B02_DNN, FinancialStatementFilters(**common))
    values = ratios_mod.compute_period(b01a, b02, days, manual)

    _audit(db, actor, f"ratios:{period}", tid)
    db.commit()
    return RatioPeriodOut(period_key=period, values=values, manual=manual)


@router.put("/ratios/inputs", response_model=RatioInputsOut)
def set_ratio_inputs(
    payload: RatioInputsIn,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> RatioInputsOut:
    _check_permission(db, actor, _EDIT_INPUTS_PERM)
    _period_range(payload.year, payload.period_key)  # validate period key
    allowed = set(ratios_mod.MANUAL_METRICS)
    saved: dict[str, Decimal] = {}
    for metric, value in payload.values.items():
        if metric not in allowed:
            continue
        existing = db.scalar(
            select(FinancialStatementRatioInput)
            .where(FinancialStatementRatioInput.tenant_id == tid)
            .where(FinancialStatementRatioInput.year == payload.year)
            .where(FinancialStatementRatioInput.period_key == payload.period_key)
            .where(FinancialStatementRatioInput.metric_key == metric)
        )
        if existing is None:
            db.add(
                FinancialStatementRatioInput(
                    tenant_id=tid,
                    year=payload.year,
                    period_key=payload.period_key,
                    metric_key=metric,
                    value=value,
                )
            )
        else:
            existing.value = value
        saved[metric] = value
    db.commit()
    return RatioInputsOut(year=payload.year, period_key=payload.period_key, values=saved)


@router.get("/condensed-balance-sheet/catalog", response_model=CondensedBsCatalog)
def get_condensed_bs_catalog(
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> CondensedBsCatalog:
    _check_permission(db, actor)
    return CondensedBsCatalog(
        items=[
            CondensedBsLine(
                id=line["id"],
                label=line["label"],
                code=line["code"],
                level=line["level"],
                kind=line["kind"],
                section=line["section"],
            )
            for line in condensed_mod.CONDENSED_DEFS
        ]
    )


@router.get("/condensed-balance-sheet/period", response_model=CondensedBsPeriodOut)
def get_condensed_bs_period(
    year: int = Query(..., ge=1900, le=9999),
    period: str = Query(...),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> CondensedBsPeriodOut:
    _check_permission(db, actor)
    from_date, to_date, _ = _period_range(year, period)
    filters = FinancialStatementFilters(tenant_id=tid, year=year, from_date=from_date, to_date=to_date)
    with get_sqlserver_conn(db, tid) as conn:
        b01a = service.run_report(conn, FinancialStatementCode.B01A_DNN, filters)
    computed = condensed_mod.compute_period(b01a)
    values = {line_id: CondensedBsValue(**value) for line_id, value in computed.items()}

    _audit(db, actor, f"condensed-bs:{period}", tid)
    db.commit()
    return CondensedBsPeriodOut(period_key=period, values=values)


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


@router.get("/{report_code}/hidden-rows", response_model=HiddenRowsOut)
def get_hidden_rows(
    report_code: FinancialStatementCode,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> HiddenRowsOut:
    _check_permission(db, actor)
    keys = db.scalars(
        select(FinancialStatementHiddenRow.row_key)
        .where(FinancialStatementHiddenRow.tenant_id == tid)
        .where(FinancialStatementHiddenRow.report_code == report_code.value)
    ).all()
    return HiddenRowsOut(row_keys=list(keys))


@router.put("/{report_code}/hidden-rows", response_model=HiddenRowsOut)
def set_hidden_rows(
    report_code: FinancialStatementCode,
    payload: HiddenRowsIn,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> HiddenRowsOut:
    _check_permission(db, actor, _MANAGE_PERM)
    db.execute(
        delete(FinancialStatementHiddenRow)
        .where(FinancialStatementHiddenRow.tenant_id == tid)
        .where(FinancialStatementHiddenRow.report_code == report_code.value)
    )
    unique_keys = list(dict.fromkeys(payload.row_keys))
    db.add_all(
        FinancialStatementHiddenRow(tenant_id=tid, report_code=report_code.value, row_key=key)
        for key in unique_keys
    )
    db.commit()
    return HiddenRowsOut(row_keys=unique_keys)

