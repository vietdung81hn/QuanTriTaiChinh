from __future__ import annotations

from contextlib import contextmanager
from decimal import Decimal
from typing import Annotated, Generator
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import and_, delete, or_, select, update
from sqlalchemy.orm import Session

from app.audit import hooks as audit_hooks
from app.auth.dependencies import get_current_user
from app.core.errors import AppError
from app.datasources.repository import DatasourceRepository
from app.datasources.sqlserver import SqlServerConnectionConfig, build_connection_string
from app.db.context import set_app_context
from app.db.session import get_db
from app.forecast import datasets
from app.forecast.models import ForecastPlanAmount, ForecastPlanRow
from app.forecast.schemas import (
    ForecastCustomRowIn,
    ForecastCustomRowOut,
    ForecastDataRowIn,
    ForecastDataRowOut,
    ForecastFormulaRowIn,
    ForecastFormulaRowOut,
    ForecastPlanOut,
    ForecastPlanSaveRequest,
    ForecastRowOut,
    ForecastSumRowIn,
    ForecastSumRowOut,
    ListItemInfo,
)
from app.rbac.service import RbacService
from app.security.secrets import StoredSecret, get_secret_provider
from app.users.models import User

router = APIRouter(tags=["forecast"])

_READ_PERMISSION = "forecast.view"
_WRITE_PERMISSION = "forecast.edit"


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


def _check_permission(db: Session, actor: User, permission_key: str = _READ_PERMISSION) -> None:
    if not RbacService(db).has_permission(actor, permission_key):
        raise AppError("Forbidden", status_code=403, code="forbidden")


@router.get("/list-items", response_model=list[ListItemInfo])
def get_list_items(
    start_year: Annotated[int, Query()],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[ListItemInfo]:
    _check_permission(db, actor)
    with _get_conn(db, tid) as conn:
        try:
            return datasets.get_list_items(conn)
        except AppError:
            raise
        except Exception:
            raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None


@router.get("/plan", response_model=ForecastPlanOut)
def get_forecast_plan(
    start_year: Annotated[int, Query()],
    start_month: Annotated[int, Query(ge=1, le=12)],
    end_year: Annotated[int, Query()],
    end_month: Annotated[int, Query(ge=1, le=12)],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> ForecastPlanOut:
    _check_permission(db, actor)

    if (start_year, start_month) > (end_year, end_month):
        raise AppError("start must be <= end", status_code=400, code="invalid_range")

    rows = list(
        db.scalars(
            select(ForecastPlanRow)
            .where(ForecastPlanRow.tenant_id == str(tid))
            .order_by(ForecastPlanRow.sort_order)
        )
    )

    row_ids = [r.id for r in rows]
    amounts_map: dict[str, dict[int, Decimal]] = {str(r.id): {} for r in rows}
    formulas_map: dict[str, dict[int, str]] = {str(r.id): {} for r in rows}
    if row_ids:
        amount_rows = list(
            db.scalars(
                select(ForecastPlanAmount).where(
                    ForecastPlanAmount.row_id.in_(row_ids),
                    or_(
                        ForecastPlanAmount.year > start_year,
                        and_(ForecastPlanAmount.year == start_year, ForecastPlanAmount.month >= start_month),
                    ),
                    or_(
                        ForecastPlanAmount.year < end_year,
                        and_(ForecastPlanAmount.year == end_year, ForecastPlanAmount.month <= end_month),
                    ),
                )
            )
        )
        for a in amount_rows:
            period_key = a.year * 100 + a.month
            amounts_map[str(a.row_id)][period_key] = a.planned_amount
            if a.formula:
                formulas_map[str(a.row_id)][period_key] = a.formula

    list_item_ids = [str(r.list_item_id) for r in rows if r.row_type == "data" and r.list_item_id]
    actuals_map: dict[str, dict[int, Decimal]] = {}
    if list_item_ids:
        with _get_conn(db, tid) as conn:
            try:
                actuals_map = datasets.get_actuals_by_list_item_ids(
                    conn, start_year, start_month, end_year, end_month, list_item_ids
                )
            except AppError:
                raise
            except Exception:
                raise AppError("Query failed", status_code=502, code="datasource_connection_failed") from None

    out_rows: list[ForecastRowOut] = []
    for r in rows:
        rid = str(r.id)
        if r.row_type == "data":
            out_rows.append(
                ForecastDataRowOut(
                    id=rid,
                    sort_order=r.sort_order,
                    row_type="data",
                    list_item_id=r.list_item_id or "",
                    list_item_name=r.list_item_name or "",
                    amounts=amounts_map.get(rid, {}),
                    actuals=actuals_map.get(r.list_item_id or "", {}),
                    formulas=formulas_map.get(rid, {}),
                )
            )
        elif r.row_type == "formula":
            out_rows.append(
                ForecastFormulaRowOut(
                    id=rid,
                    sort_order=r.sort_order,
                    row_type="formula",
                    label=r.label or "",
                    formula=r.formula or "",
                    flow_type=r.flow_type,
                )
            )
        elif r.row_type == "custom":
            out_rows.append(
                ForecastCustomRowOut(
                    id=rid,
                    sort_order=r.sort_order,
                    row_type="custom",
                    label=r.label or "",
                    amounts=amounts_map.get(rid, {}),
                    formulas=formulas_map.get(rid, {}),
                )
            )
        else:
            out_rows.append(
                ForecastSumRowOut(
                    id=rid,
                    sort_order=r.sort_order,
                    row_type="sum",
                    label=r.label or "",
                    use_range=r.use_range,
                    excluded_row_ids=[str(eid) for eid in (r.excluded_row_ids or [])],
                    flow_type=r.flow_type,
                )
            )

    return ForecastPlanOut(
        start_year=start_year, start_month=start_month,
        end_year=end_year, end_month=end_month,
        rows=out_rows,
    )


@router.put("/plan", response_model=ForecastPlanOut)
def save_forecast_plan(
    body: ForecastPlanSaveRequest,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> ForecastPlanOut:
    _check_permission(db, actor, _WRITE_PERMISSION)

    # Load all existing rows for this tenant
    existing: dict[UUID, ForecastPlanRow] = {
        r.id: r
        for r in db.scalars(select(ForecastPlanRow).where(ForecastPlanRow.tenant_id == str(tid)))
    }

    payload_ids: set[UUID] = {UUID(r.id) for r in body.rows if r.id}

    # Delete rows removed by the user (cascade removes their amounts)
    for eid in set(existing.keys()) - payload_ids:
        db.delete(existing[eid])

    # Upsert rows
    saved_rows: list[tuple[UUID, ForecastDataRowIn | ForecastSumRowIn | ForecastFormulaRowIn | ForecastCustomRowIn]] = []
    for row_in in body.rows:
        row_id = UUID(row_in.id) if row_in.id else UUID(int=0)  # id is always set by frontend
        if row_id in existing:
            if isinstance(row_in, ForecastDataRowIn):
                extra = dict(list_item_id=row_in.list_item_id, list_item_name=row_in.list_item_name)
            elif isinstance(row_in, ForecastFormulaRowIn):
                extra = dict(label=row_in.label, formula=row_in.formula, flow_type=row_in.flow_type)
            elif isinstance(row_in, ForecastCustomRowIn):
                extra = dict(label=row_in.label)
            else:
                extra = dict(label=row_in.label, use_range=row_in.use_range, excluded_row_ids=row_in.excluded_row_ids, flow_type=row_in.flow_type)
            db.execute(
                update(ForecastPlanRow)
                .where(ForecastPlanRow.id == row_id)
                .values(sort_order=row_in.sort_order, **extra)
            )
        else:
            if isinstance(row_in, ForecastDataRowIn):
                db.add(ForecastPlanRow(
                    id=row_id, tenant_id=tid,
                    sort_order=row_in.sort_order, row_type="data",
                    list_item_id=row_in.list_item_id, list_item_name=row_in.list_item_name,
                    label=None, use_range=True, excluded_row_ids=[],
                ))
            elif isinstance(row_in, ForecastFormulaRowIn):
                db.add(ForecastPlanRow(
                    id=row_id, tenant_id=tid,
                    sort_order=row_in.sort_order, row_type="formula",
                    list_item_id=None, list_item_name=None,
                    label=row_in.label, formula=row_in.formula,
                    use_range=True, excluded_row_ids=[],
                    flow_type=row_in.flow_type,
                ))
            elif isinstance(row_in, ForecastCustomRowIn):
                db.add(ForecastPlanRow(
                    id=row_id, tenant_id=tid,
                    sort_order=row_in.sort_order, row_type="custom",
                    list_item_id=None, list_item_name=None,
                    label=row_in.label,
                    use_range=True, excluded_row_ids=[],
                ))
            else:
                db.add(ForecastPlanRow(
                    id=row_id, tenant_id=tid,
                    sort_order=row_in.sort_order, row_type="sum",
                    list_item_id=None, list_item_name=None,
                    label=row_in.label, use_range=row_in.use_range,
                    excluded_row_ids=row_in.excluded_row_ids,
                    flow_type=row_in.flow_type,
                ))
        saved_rows.append((row_id, row_in))

    db.flush()

    # Replace amounts for the selected range only (amounts outside range are untouched)
    data_row_ids = [rid for rid, row_in in saved_rows if isinstance(row_in, (ForecastDataRowIn, ForecastCustomRowIn))]
    if data_row_ids:
        db.execute(
            delete(ForecastPlanAmount).where(
                ForecastPlanAmount.row_id.in_(data_row_ids),
                or_(
                    ForecastPlanAmount.year > body.start_year,
                    and_(ForecastPlanAmount.year == body.start_year, ForecastPlanAmount.month >= body.start_month),
                ),
                or_(
                    ForecastPlanAmount.year < body.end_year,
                    and_(ForecastPlanAmount.year == body.end_year, ForecastPlanAmount.month <= body.end_month),
                ),
            )
        )
        for rid, row_in in saved_rows:
            if isinstance(row_in, (ForecastDataRowIn, ForecastCustomRowIn)):
                for period_key, amount in row_in.amounts.items():
                    db.add(ForecastPlanAmount(
                        row_id=rid,
                        year=period_key // 100,
                        month=period_key % 100,
                        planned_amount=amount,
                        formula=row_in.formulas.get(period_key),
                    ))

    actuals_map_save: dict[str, dict[int, Decimal]] = {}
    data_list_item_ids = [
        row_in.list_item_id
        for _, row_in in saved_rows
        if isinstance(row_in, ForecastDataRowIn) and row_in.list_item_id  # not custom rows
    ]
    if data_list_item_ids:
        with _get_conn(db, tid) as conn:
            try:
                actuals_map_save = datasets.get_actuals_by_list_item_ids(
                    conn, body.start_year, body.start_month,
                    body.end_year, body.end_month, data_list_item_ids
                )
            except Exception:
                pass

    out_rows: list[ForecastRowOut] = []
    for rid, row_in in saved_rows:
        if isinstance(row_in, ForecastDataRowIn):
            out_rows.append(ForecastDataRowOut(
                id=str(rid), sort_order=row_in.sort_order, row_type="data",
                list_item_id=row_in.list_item_id, list_item_name=row_in.list_item_name,
                amounts=row_in.amounts,
                actuals=actuals_map_save.get(row_in.list_item_id, {}),
                formulas=row_in.formulas,
            ))
        elif isinstance(row_in, ForecastFormulaRowIn):
            out_rows.append(ForecastFormulaRowOut(
                id=str(rid), sort_order=row_in.sort_order, row_type="formula",
                label=row_in.label, formula=row_in.formula,
                flow_type=row_in.flow_type,
            ))
        elif isinstance(row_in, ForecastCustomRowIn):
            out_rows.append(ForecastCustomRowOut(
                id=str(rid), sort_order=row_in.sort_order, row_type="custom",
                label=row_in.label, amounts=row_in.amounts, formulas=row_in.formulas,
            ))
        else:
            out_rows.append(ForecastSumRowOut(
                id=str(rid), sort_order=row_in.sort_order, row_type="sum",
                label=row_in.label, use_range=row_in.use_range,
                excluded_row_ids=row_in.excluded_row_ids,
                flow_type=row_in.flow_type,
            ))

    audit_hooks.forecast_plan_saved(db, tenant_id=tid, actor_user_id=actor.id, year=body.start_year)
    db.commit()

    return ForecastPlanOut(
        start_year=body.start_year, start_month=body.start_month,
        end_year=body.end_year, end_month=body.end_month,
        rows=out_rows,
    )


@router.delete("/plan", status_code=204)
def delete_forecast_plan(
    start_year: Annotated[int, Query()],
    start_month: Annotated[int, Query(ge=1, le=12)],
    end_year: Annotated[int, Query()],
    end_month: Annotated[int, Query(ge=1, le=12)],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> None:
    _check_permission(db, actor, _WRITE_PERMISSION)
    row_ids = list(db.scalars(
        select(ForecastPlanRow.id).where(ForecastPlanRow.tenant_id == str(tid))
    ))
    if row_ids:
        db.execute(
            delete(ForecastPlanAmount).where(
                ForecastPlanAmount.row_id.in_(row_ids),
                or_(
                    ForecastPlanAmount.year > start_year,
                    and_(ForecastPlanAmount.year == start_year, ForecastPlanAmount.month >= start_month),
                ),
                or_(
                    ForecastPlanAmount.year < end_year,
                    and_(ForecastPlanAmount.year == end_year, ForecastPlanAmount.month <= end_month),
                ),
            )
        )
    audit_hooks.forecast_plan_deleted(db, tenant_id=tid, actor_user_id=actor.id, year=start_year)
    db.commit()
