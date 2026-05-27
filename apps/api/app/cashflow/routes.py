from __future__ import annotations

from contextlib import contextmanager
from datetime import date
from typing import Annotated, Generator
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.audit import hooks as audit_hooks
from app.auth.dependencies import get_current_user
from app.cashflow import datasets
from app.cashflow.schemas import (
    CashflowByDayPoint,
    CashflowByMonthPoint,
    CashflowCategory,
    CashflowCategoryPivot,
    CashflowFilter,
    CashflowFund,
    CashflowStructureSlice,
    CashflowSummary,
    CashflowTopCounterparty,
    CashflowTransactionPage,
    FundBalanceSummary,
    FundHistoryPoint,
)
from app.core.errors import AppError
from app.datasources.repository import DatasourceRepository
from app.datasources.sqlserver import SqlServerConnectionConfig, build_connection_string
from app.db.context import set_app_context
from app.db.session import get_db
from app.rbac.service import RbacService
from app.security.secrets import StoredSecret, get_secret_provider
from app.users.models import User

cashflow_router = APIRouter(tags=["cashflow"])
funds_router = APIRouter(tags=["funds"])

_PERMISSION = "cashflow.view"


def _get_tid(
    tenant_id: Annotated[UUID | None, Query()] = None,
    actor: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UUID:
    """Resolve effective tenant UUID for the request.

    Regular users: use actor.tenant_id from the DB record.
    Internal admins: require ?tenant_id= query param; set RLS context for subsequent queries.
    """
    if actor.tenant_id is not None:
        return actor.tenant_id
    if actor.is_internal_admin and tenant_id is not None:
        set_app_context(db, user_id=actor.id, tenant_id=tenant_id, is_internal_admin=True)
        return tenant_id
    raise AppError("Tenant context required", status_code=400, code="tenant_context_required")


@contextmanager
def _get_conn(db: Session, tid: UUID) -> Generator:
    repo = DatasourceRepository(db)
    active = [ds for ds in repo.list_for_tenant(tid) if ds.is_active]
    if not active:
        raise AppError(
            "No active datasource configured",
            status_code=502,
            code="datasource_not_configured",
        )

    ds = active[0]
    password = ""
    if not ds.use_windows_auth:
        password = get_secret_provider().reveal(
            StoredSecret(secret_ref=ds.secret_ref, encrypted_payload=ds.encrypted_payload)
        )
    config = SqlServerConnectionConfig(
        server_host=ds.server_host,
        port=ds.port,
        instance_name=ds.instance_name,
        database_name=ds.database_name,
        username=ds.username,
        password=password,
        use_windows_auth=ds.use_windows_auth,
        encrypt_connection=ds.encrypt_connection,
        trust_server_certificate=ds.trust_server_certificate,
    )

    import pyodbc

    try:
        conn = pyodbc.connect(build_connection_string(config), timeout=10)
    except Exception:
        raise AppError(
            "SQL Server connection failed",
            status_code=502,
            code="datasource_connection_failed",
        ) from None
    try:
        yield conn
    finally:
        conn.close()


def _check_permission(db: Session, actor: User) -> None:
    if not RbacService(db).has_permission(actor, _PERMISSION):
        raise AppError("Forbidden", status_code=403, code="forbidden")


def _audit(db: Session, actor: User, endpoint: str, tid: UUID | None = None) -> None:
    audit_hooks.cashflow_report_viewed(
        db, tenant_id=tid or actor.tenant_id, actor_user_id=actor.id, endpoint=endpoint
    )


# ---------------------------------------------------------------------------
# Cashflow endpoints
# ---------------------------------------------------------------------------


@cashflow_router.get("/summary", response_model=CashflowSummary)
def get_summary(
    filters: Annotated[CashflowFilter, Depends()],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> CashflowSummary:
    _check_permission(db, actor)
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_cashflow_summary(conn, filters)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "summary", tid)
    db.commit()
    return result


@cashflow_router.get("/transactions", response_model=CashflowTransactionPage)
def get_transactions(
    filters: Annotated[CashflowFilter, Depends()],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> CashflowTransactionPage:
    _check_permission(db, actor)
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_cashflow_transactions(conn, filters)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "transactions", tid)
    db.commit()
    return result


@cashflow_router.get("/by-day", response_model=list[CashflowByDayPoint])
def get_by_day(
    filters: Annotated[CashflowFilter, Depends()],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[CashflowByDayPoint]:
    _check_permission(db, actor)
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_cashflow_by_day(conn, filters)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "by-day", tid)
    db.commit()
    return result


@cashflow_router.get("/by-month", response_model=list[CashflowByMonthPoint])
def get_by_month(
    filters: Annotated[CashflowFilter, Depends()],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[CashflowByMonthPoint]:
    _check_permission(db, actor)
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_cashflow_by_month(conn, filters)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "by-month", tid)
    db.commit()
    return result


@cashflow_router.get("/inflow-structure", response_model=list[CashflowStructureSlice])
def get_inflow_structure(
    filters: Annotated[CashflowFilter, Depends()],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[CashflowStructureSlice]:
    _check_permission(db, actor)
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_inflow_structure(conn, filters)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "inflow-structure", tid)
    db.commit()
    return result


@cashflow_router.get("/outflow-structure", response_model=list[CashflowStructureSlice])
def get_outflow_structure(
    filters: Annotated[CashflowFilter, Depends()],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[CashflowStructureSlice]:
    _check_permission(db, actor)
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_outflow_structure(conn, filters)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "outflow-structure", tid)
    db.commit()
    return result


@cashflow_router.get("/top-customers", response_model=list[CashflowTopCounterparty])
def get_top_customers(
    filters: Annotated[CashflowFilter, Depends()],
    limit: Annotated[int, Query(ge=1, le=100)] = 10,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[CashflowTopCounterparty]:
    _check_permission(db, actor)
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_top_customers(conn, filters, limit)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "top-customers", tid)
    db.commit()
    return result


@cashflow_router.get("/top-suppliers", response_model=list[CashflowTopCounterparty])
def get_top_suppliers(
    filters: Annotated[CashflowFilter, Depends()],
    limit: Annotated[int, Query(ge=1, le=100)] = 10,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[CashflowTopCounterparty]:
    _check_permission(db, actor)
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_top_suppliers(conn, filters, limit)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "top-suppliers", tid)
    db.commit()
    return result


@cashflow_router.get("/category-pivot", response_model=CashflowCategoryPivot)
def get_category_pivot(
    filters: Annotated[CashflowFilter, Depends()],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> CashflowCategoryPivot:
    _check_permission(db, actor)
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_category_pivot(conn, filters)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "category-pivot", tid)
    db.commit()
    return result


@cashflow_router.get("/categories", response_model=list[CashflowCategory])
def get_categories(
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[CashflowCategory]:
    _check_permission(db, actor)
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_categories(conn)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "categories", tid)
    db.commit()
    return result


@cashflow_router.get("/funds", response_model=list[CashflowFund])
def get_cashflow_funds(
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[CashflowFund]:
    _check_permission(db, actor)
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_funds(conn)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "funds-lookup", tid)
    db.commit()
    return result


# ---------------------------------------------------------------------------
# Funds endpoints
# ---------------------------------------------------------------------------


@funds_router.get("/balances", response_model=FundBalanceSummary)
def get_fund_balances(
    as_of_date: Annotated[date | None, Query()] = None,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> FundBalanceSummary:
    _check_permission(db, actor)
    effective_date = as_of_date or date.today()
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_fund_balances(conn, effective_date)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "fund-balances", tid)
    db.commit()
    return result


@funds_router.get("/history", response_model=list[FundHistoryPoint])
def get_fund_history(
    bank_account_id: str,
    year: int,
    month: Annotated[int | None, Query()] = None,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[FundHistoryPoint]:
    _check_permission(db, actor)
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_fund_history(conn, bank_account_id, year, month)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "fund-history", tid)
    db.commit()
    return result
