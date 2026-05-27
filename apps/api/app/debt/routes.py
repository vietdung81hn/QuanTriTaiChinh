from __future__ import annotations

from contextlib import contextmanager
from datetime import date
from typing import Annotated, Generator
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.audit import hooks as audit_hooks
from app.auth.dependencies import get_current_user
from app.core.errors import AppError
from app.datasources.repository import DatasourceRepository
from app.datasources.sqlserver import SqlServerConnectionConfig, build_connection_string
from app.db.context import set_app_context
from app.db.session import get_db
from app.debt import datasets
from app.debt.schemas import (
    DebtByCustomer,
    DebtDashboard,
    DebtFilter,
    DebtItemPage,
    DebtScheduleEvent,
    DebtScheduleKpi,
    DebtSummary,
)
from app.rbac.service import RbacService
from app.reports.models import ReportSupplementalData
from app.security.secrets import StoredSecret, get_secret_provider
from app.users.models import User

router = APIRouter(tags=["debt"])

_PERMISSION = "debt.view"
_REPORT_KEY = "debt_report"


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
    audit_hooks.debt_report_viewed(
        db, tenant_id=tid or actor.tenant_id, actor_user_id=actor.id, endpoint=endpoint
    )


@router.get("/summary", response_model=DebtSummary)
def get_debt_summary(
    filters: Annotated[DebtFilter, Depends()],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> DebtSummary:
    _check_permission(db, actor)
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_debt_summary(conn, filters)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "summary", tid)
    db.commit()
    return result


@router.get("/items", response_model=DebtItemPage)
def get_debt_items(
    filters: Annotated[DebtFilter, Depends()],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> DebtItemPage:
    _check_permission(db, actor)
    supp_entries = list(
        db.scalars(
            select(ReportSupplementalData).where(
                ReportSupplementalData.tenant_id == tid,
                ReportSupplementalData.report_key == _REPORT_KEY,
                ReportSupplementalData.scope == "row",
            )
        )
    )
    supp_map = {e.row_key: e.data for e in supp_entries}
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_debt_items(conn, filters, supp_map)
        except AppError:
            raise
        except Exception as _exc:
            raise AppError(f"Query failed: {_exc}", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "items", tid)
    db.commit()
    return result


@router.get("/dashboard", response_model=DebtDashboard)
def get_debt_dashboard(
    year: int = Query(...),
    month: int | None = Query(None, ge=1, le=12),
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> DebtDashboard:
    _check_permission(db, actor)
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_debt_dashboard(conn, year, month, date_from, date_to)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "dashboard", tid)
    db.commit()
    return result


@router.get("/by-customer", response_model=list[DebtByCustomer])
def get_debt_by_customer(
    year: int = Query(...),
    month: int | None = Query(None, ge=1, le=12),
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[DebtByCustomer]:
    _check_permission(db, actor)
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_debt_by_customer(conn, year, month, date_from, date_to)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "by-customer", tid)
    db.commit()
    return result


@router.get("/by-supplier", response_model=list[DebtByCustomer])
def get_debt_by_supplier(
    year: int = Query(...),
    month: int | None = Query(None, ge=1, le=12),
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[DebtByCustomer]:
    _check_permission(db, actor)
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_debt_by_supplier(conn, year, month, date_from, date_to)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "by-supplier", tid)
    db.commit()
    return result


@router.get("/schedule/kpi", response_model=DebtScheduleKpi)
def get_schedule_kpi(
    year: int = Query(...),
    month: int = Query(..., ge=1, le=12),
    debt_type: str = Query(default="all"),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> DebtScheduleKpi:
    _check_permission(db, actor)
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_schedule_kpi(conn, year, month, debt_type)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "schedule/kpi", tid)
    db.commit()
    return result


@router.get("/schedule/events", response_model=list[DebtScheduleEvent])
def get_schedule_events(
    year: int = Query(...),
    month: int = Query(..., ge=1, le=12),
    debt_type: str = Query(default="all"),
    view: str = Query(default="month"),
    week_start: date | None = Query(default=None),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[DebtScheduleEvent]:
    _check_permission(db, actor)
    ws = week_start if view == "week" else None
    with _get_conn(db, tid) as conn:
        try:
            result = datasets.get_schedule_events(conn, year, month, ws, debt_type)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None
    _audit(db, actor, "schedule/events", tid)
    db.commit()
    return result
