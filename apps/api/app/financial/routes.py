from __future__ import annotations

import logging
from decimal import Decimal
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)

from app.auth.dependencies import get_current_user
from app.core.errors import AppError
from app.datasources.repository import DatasourceRepository
from app.datasources.connection import config_from_model
from app.datasources.sqlserver import build_connection_string
from app.db.context import set_app_context
from app.db.session import get_db
from app.financial.compute import compute_rows, fetch_corresponding_accounts
from app.financial.models import FinancialPlan, FinancialPlanRow, FinancialScenario
from app.financial.schemas import (
    AccountInfo,
    BreakEvenMonthPoint,
    BreakEvenOut,
    CorrespondingAccountInfo,
    CostBreakdownItem,
    DashboardOut,
    ExpenseItemInfo,
    FinancialDataRowIn,
    FinancialFormulaRowIn,
    FinancialPlanOut,
    FinancialPlanRangeOut,
    FinancialPlanRangeSaveRequest,
    FinancialPlanSaveRequest,
    FinancialPlanWithRowsOut,
    FlowRowSummary,
    MonthlyFlowPoint,
    FinancialRowOut,
    FinancialScenarioCreate,
    FinancialScenarioOut,
    FinancialScenarioPatch,
    RowReorderItem,
    SensitivityRow,
)
from app.rbac.service import RbacService
from app.security.secrets import StoredSecret, get_secret_provider
from app.users.models import User

router = APIRouter(tags=["financial"])

_VIEW_PERM = "financial_analysis.view"
_EDIT_PERM = "financial_analysis.edit"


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


def _check_perm(db: Session, actor: User, perm: str) -> None:
    if not RbacService(db).has_permission(actor, perm):
        raise AppError("Forbidden", status_code=403, code="forbidden")


def _get_plan_or_404(db: Session, plan_id: UUID, tid: UUID) -> FinancialPlan:
    plan = db.scalar(
        select(FinancialPlan).where(
            FinancialPlan.id == plan_id,
            FinancialPlan.tenant_id == str(tid),
        )
    )
    if not plan:
        raise AppError("Plan not found", status_code=404, code="not_found")
    return plan


def _get_sql_conn(db: Session, tid: UUID):
    """Return a pyodbc connection or None if no active datasource."""
    repo = DatasourceRepository(db)
    active = [ds for ds in repo.list_for_tenant(tid) if ds.is_active]
    if not active:
        return None
    ds = active[0]
    password = ""
    if not ds.use_windows_auth:
        password = get_secret_provider().reveal(
            StoredSecret(secret_ref=ds.secret_ref, encrypted_payload=ds.encrypted_payload)
        )
    config = config_from_model(ds, password)
    try:
        import pyodbc
        return pyodbc.connect(build_connection_string(config), timeout=10)
    except Exception:
        return None


def _build_row_out(computed: dict) -> FinancialRowOut:
    from app.financial.schemas import FinancialHeaderRowOut, FinancialDataRowOut, FinancialFormulaRowOut, AccountConfigItem, RowFormatConfig
    rt = computed["row_type"]
    rf_raw = computed.get("row_format")
    row_fmt = RowFormatConfig(**rf_raw) if rf_raw else None
    base = dict(
        id=computed["id"], sort_order=computed["sort_order"], name=computed["name"],
        row_format=row_fmt, flow_type=computed.get("flow_type"),
    )
    if rt == "header":
        return FinancialHeaderRowOut(row_type="header", **base)
    if rt == "data":
        cfg = [AccountConfigItem(**c) for c in (computed["account_config"] or [])]
        raw_pf = computed.get("plan_formulas") or {}
        plan_formulas = {int(k): v for k, v in raw_pf.items()} if raw_pf else {}
        return FinancialDataRowOut(
            row_type="data", account_config=cfg,
            plan=computed["plan"], actual=computed["actual"],
            cost_type=computed.get("cost_type"),
            plan_formulas=plan_formulas,
            **base,
        )
    return FinancialFormulaRowOut(
        row_type="formula", formula=computed["formula"] or "",
        plan=computed["plan"], actual=computed["actual"],
        **base,
    )


# ---- Plan CRUD ----

@router.get("/plans", response_model=list[FinancialPlanOut])
def list_plans(
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[FinancialPlanOut]:
    _check_perm(db, actor, _VIEW_PERM)
    plans = list(db.scalars(select(FinancialPlan).where(FinancialPlan.tenant_id == str(tid)).order_by(FinancialPlan.year.desc())))
    return [FinancialPlanOut(id=str(p.id), year=p.year, tax_rate=p.tax_rate) for p in plans]


@router.get("/plans/{plan_id}", response_model=FinancialPlanWithRowsOut)
def get_plan(
    plan_id: UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> FinancialPlanWithRowsOut:
    _check_perm(db, actor, _VIEW_PERM)
    plan = _get_plan_or_404(db, plan_id, tid)
    db_rows = list(db.scalars(select(FinancialPlanRow).where(FinancialPlanRow.plan_id == plan_id)))
    sql_conn = _get_sql_conn(db, tid)
    try:
        computed = compute_rows(db_rows, plan.year, sql_conn)
    except Exception:
        computed = compute_rows(db_rows, plan.year, None)
    finally:
        if sql_conn:
            sql_conn.close()
    return FinancialPlanWithRowsOut(
        id=str(plan.id), year=plan.year, tax_rate=plan.tax_rate,
        rows=[_build_row_out(r) for r in computed],
    )


@router.put("/plans")
def save_plan(
    body: FinancialPlanSaveRequest,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
):
    _check_perm(db, actor, _EDIT_PERM)
    for r in body.rows:
        if isinstance(r, FinancialDataRowIn) and r.account_config:
            logger.info("SAVE_DIAG row=%r account_config=%r", r.name,
                        [{"code": c.account_code, "side": c.side, "exclude_corr": c.exclude_corr} for c in r.account_config])
    result = _save_plan_impl(body, db, actor, tid)
    return JSONResponse(content=result.model_dump(mode="json"))


def _save_plan_impl(body, db, actor, tid):
    # Upsert plan
    plan = db.scalar(
        select(FinancialPlan).where(
            FinancialPlan.tenant_id == str(tid),
            FinancialPlan.year == body.year,
        )
    )
    if plan is None:
        plan = FinancialPlan(id=uuid4(), tenant_id=tid, year=body.year, tax_rate=body.tax_rate)
        db.add(plan)
        db.flush()
    else:
        db.execute(
            update(FinancialPlan).where(FinancialPlan.id == plan.id).values(tax_rate=body.tax_rate)
        )

    plan_id = plan.id

    # Upsert rows
    existing: dict[UUID, FinancialPlanRow] = {
        r.id: r for r in db.scalars(select(FinancialPlanRow).where(FinancialPlanRow.plan_id == plan_id))
    }
    payload_ids = {UUID(r.id) for r in body.rows if r.id}

    for eid in set(existing.keys()) - payload_ids:
        db.delete(existing[eid])

    for row_in in body.rows:
        row_id = UUID(row_in.id) if row_in.id else uuid4()
        if row_id in existing:
            vals = _row_update_vals(row_in)
            db.execute(update(FinancialPlanRow).where(FinancialPlanRow.id == row_id).values(**vals))
        else:
            db.add(_make_row(row_id, plan_id, row_in))

    db.flush()

    db_rows = list(db.scalars(select(FinancialPlanRow).where(FinancialPlanRow.plan_id == plan_id)))
    sql_conn = _get_sql_conn(db, tid)
    try:
        computed = compute_rows(db_rows, body.year, sql_conn)
    except Exception:
        # SQL Server query failed — fall back to zeros (stub mode)
        computed = compute_rows(db_rows, body.year, None)
    finally:
        if sql_conn:
            sql_conn.close()

    db.commit()
    return FinancialPlanWithRowsOut(
        id=str(plan_id), year=body.year, tax_rate=body.tax_rate,
        rows=[_build_row_out(r) for r in computed],
    )


@router.delete("/plans/{plan_id}", status_code=204)
def delete_plan(
    plan_id: UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> None:
    _check_perm(db, actor, _EDIT_PERM)
    plan = _get_plan_or_404(db, plan_id, tid)
    db.delete(plan)
    db.commit()


# ---- Plan range (khoảng tháng→tháng, vắt qua nhiều năm) ----


def _build_periods(from_year: int, from_month: int, to_year: int, to_month: int):
    """Chuẩn hoá khoảng (đảo nếu nhập ngược) và liệt kê tháng-trong-khoảng theo từng năm.

    Trả về ((fy, fm, ty, tm), months_by_year) với months_by_year[y] = [tháng...]."""
    if (from_year, from_month) > (to_year, to_month):
        from_year, from_month, to_year, to_month = to_year, to_month, from_year, from_month
    months_by_year: dict[int, list[int]] = {}
    for y in range(from_year, to_year + 1):
        m_start = from_month if y == from_year else 1
        m_end = to_month if y == to_year else 12
        months_by_year[y] = list(range(m_start, m_end + 1))
    return (from_year, from_month, to_year, to_month), months_by_year


def _compute_plan_range(db, tid, from_year, from_month, to_year, to_month) -> FinancialPlanRangeOut:
    """Gộp các kế hoạch-năm trong khoảng thành 1 danh sách row hợp nhất, ô keyed period_key.

    Căn hàng giữa các năm theo `name` (đồng nhất với dashboard); thứ tự lấy theo năm sớm nhất."""
    (fy, fm, ty, tm), months_by_year = _build_periods(from_year, from_month, to_year, to_month)
    sql_conn = _get_sql_conn(db, tid)
    tax_rate = Decimal("20.00")
    unified: dict[str, dict] = {}
    order: list[str] = []
    plan_years: set[int] = set()
    try:
        # Pass 1: các năm CÓ kế hoạch → dựng cấu trúc hợp nhất + KH (plan) + TT (actual).
        for y in sorted(months_by_year):
            plan = db.scalar(
                select(FinancialPlan).where(
                    FinancialPlan.tenant_id == str(tid),
                    FinancialPlan.year == y,
                )
            )
            if plan is None:
                continue
            plan_years.add(y)
            if y == fy:
                tax_rate = plan.tax_rate
            db_rows = list(db.scalars(select(FinancialPlanRow).where(FinancialPlanRow.plan_id == plan.id)))
            try:
                computed = compute_rows(db_rows, y, sql_conn)
            except Exception:
                computed = compute_rows(db_rows, y, None)
            for c in computed:
                name = c["name"]
                u = unified.get(name)
                if u is None:
                    u = unified[name] = {
                        "id": c["id"], "name": name, "row_type": c["row_type"],
                        "account_config": c["account_config"], "formula": c["formula"],
                        "row_format": c["row_format"], "flow_type": c["flow_type"],
                        "cost_type": c["cost_type"],
                        "plan": {}, "actual": {}, "plan_formulas": {},
                    }
                    order.append(name)
                pf = c.get("plan_formulas") or {}
                for m in months_by_year[y]:
                    pk = y * 100 + m
                    if m in c["plan"]:
                        u["plan"][pk] = c["plan"][m]
                    if m in c["actual"]:
                        u["actual"][pk] = c["actual"][m]
                    if str(m) in pf:
                        u["plan_formulas"][pk] = pf[str(m)]
                    elif m in pf:
                        u["plan_formulas"][pk] = pf[m]

        # Pass 2: năm trong khoảng nhưng CHƯA có kế hoạch → KH để trống, nhưng vẫn lấy TT
        # từ SQL Server theo account_config của cấu trúc hợp nhất (dùng row tạm, không lưu DB).
        if order:
            for y in sorted(months_by_year):
                if y in plan_years:
                    continue
                synthetic = [
                    FinancialPlanRow(
                        id=uuid4(), name=name, row_type=unified[name]["row_type"], sort_order=i,
                        account_config=unified[name]["account_config"], formula=unified[name]["formula"],
                        flow_type=unified[name]["flow_type"], cost_type=unified[name]["cost_type"],
                    )
                    for i, name in enumerate(order)
                ]
                try:
                    computed = compute_rows(synthetic, y, sql_conn)
                except Exception:
                    computed = compute_rows(synthetic, y, None)
                for c in computed:
                    u = unified.get(c["name"])
                    if u is None:
                        continue
                    for m in months_by_year[y]:
                        if m in c["actual"]:
                            u["actual"][y * 100 + m] = c["actual"][m]
    finally:
        if sql_conn:
            sql_conn.close()

    rows_out = [_build_row_out({**unified[name], "sort_order": i}) for i, name in enumerate(order)]
    return FinancialPlanRangeOut(
        from_year=fy, from_month=fm, to_year=ty, to_month=tm, tax_rate=tax_rate, rows=rows_out,
    )


@router.get("/plan-range", response_model=FinancialPlanRangeOut)
def get_plan_range(
    from_year: Annotated[int, Query()],
    from_month: Annotated[int, Query(ge=1, le=12)],
    to_year: Annotated[int, Query()],
    to_month: Annotated[int, Query(ge=1, le=12)],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> FinancialPlanRangeOut:
    _check_perm(db, actor, _VIEW_PERM)
    return _compute_plan_range(db, tid, from_year, from_month, to_year, to_month)


def _range_row_vals(row_in, sort_order: int, year: int, in_range_months: list[int], existing_row) -> dict:
    """Vals để upsert 1 row của năm `year`; chỉ đụng các cột tháng-trong-khoảng (giữ tháng ngoài).

    Với data row: decode period_key→(year,month), lọc đúng năm + tháng-trong-khoảng; merge
    plan_formulas (giữ entry tháng ngoài khoảng của row hiện có)."""
    fmt = row_in.row_format.model_dump() if row_in.row_format else None
    vals: dict = {
        "sort_order": sort_order, "name": row_in.name, "row_format": fmt,
        "flow_type": getattr(row_in, "flow_type", None),
    }
    in_range = set(in_range_months)
    if isinstance(row_in, FinancialDataRowIn):
        month_plan: dict[int, Decimal] = {}
        for pk, v in row_in.plan.items():
            yy, mm = divmod(int(pk), 100)
            if yy == year and mm in in_range:
                month_plan[mm] = v
        month_formulas: dict[str, str] = {}
        for pk, f in row_in.plan_formulas.items():
            yy, mm = divmod(int(pk), 100)
            if yy == year and mm in in_range:
                month_formulas[str(mm)] = f
        vals["account_config"] = [c.model_dump() for c in row_in.account_config]
        vals["cost_type"] = row_in.cost_type
        vals["formula"] = None
        for mm in in_range:
            vals[f"m{mm:02d}"] = month_plan.get(mm)
        existing_pf = (existing_row.plan_formulas or {}) if existing_row else {}
        merged = {k: v for k, v in existing_pf.items() if int(k) not in in_range}
        merged.update(month_formulas)
        vals["plan_formulas"] = merged
    elif isinstance(row_in, FinancialFormulaRowIn):
        vals.update({"formula": row_in.formula, "account_config": None, "cost_type": None, "plan_formulas": None})
        for mm in in_range:
            vals[f"m{mm:02d}"] = None
    else:  # header
        vals.update({"account_config": None, "formula": None, "cost_type": None, "plan_formulas": None})
        for mm in in_range:
            vals[f"m{mm:02d}"] = None
    return vals


def _save_plan_range_impl(body: FinancialPlanRangeSaveRequest, db, tid) -> FinancialPlanRangeOut:
    (fy, fm, ty, tm), months_by_year = _build_periods(
        body.from_year, body.from_month, body.to_year, body.to_month,
    )
    for y in sorted(months_by_year):
        in_range_months = months_by_year[y]
        plan = db.scalar(
            select(FinancialPlan).where(
                FinancialPlan.tenant_id == str(tid),
                FinancialPlan.year == y,
            )
        )
        if plan is None:
            plan = FinancialPlan(id=uuid4(), tenant_id=tid, year=y, tax_rate=body.tax_rate)
            db.add(plan)
            db.flush()
        else:
            db.execute(update(FinancialPlan).where(FinancialPlan.id == plan.id).values(tax_rate=body.tax_rate))
        plan_id = plan.id

        # Căn hàng theo name (giả định tên không trùng — như dashboard)
        existing = {r.name: r for r in db.scalars(select(FinancialPlanRow).where(FinancialPlanRow.plan_id == plan_id))}
        seen: set[str] = set()
        for i, row_in in enumerate(body.rows):
            seen.add(row_in.name)
            existing_row = existing.get(row_in.name)
            vals = _range_row_vals(row_in, i, y, in_range_months, existing_row)
            if existing_row is None:
                db.add(FinancialPlanRow(id=uuid4(), plan_id=plan_id, row_type=row_in.row_type, **vals))
            else:
                db.execute(update(FinancialPlanRow).where(FinancialPlanRow.id == existing_row.id).values(**vals))
        # Xoá cấu trúc: row có ở năm này nhưng không còn trong tập hợp nhất
        for name, row in existing.items():
            if name not in seen:
                db.delete(row)
        db.flush()

    db.commit()
    return _compute_plan_range(db, tid, fy, fm, ty, tm)


@router.put("/plan-range")
def save_plan_range(
    body: FinancialPlanRangeSaveRequest,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
):
    _check_perm(db, actor, _EDIT_PERM)
    result = _save_plan_range_impl(body, db, tid)
    return JSONResponse(content=result.model_dump(mode="json"))


# ---- Row reorder ----

@router.patch("/plans/{plan_id}/rows/reorder", status_code=204)
def reorder_rows(
    plan_id: UUID,
    body: list[RowReorderItem],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> None:
    _check_perm(db, actor, _EDIT_PERM)
    _get_plan_or_404(db, plan_id, tid)
    for item in body:
        db.execute(
            update(FinancialPlanRow)
            .where(FinancialPlanRow.id == UUID(item.id), FinancialPlanRow.plan_id == plan_id)
            .values(sort_order=item.sort_order)
        )
    db.commit()


# ---- Scenarios ----

@router.get("/plans/{plan_id}/scenarios", response_model=list[FinancialScenarioOut])
def list_scenarios(
    plan_id: UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[FinancialScenarioOut]:
    _check_perm(db, actor, _VIEW_PERM)
    _get_plan_or_404(db, plan_id, tid)
    rows = list(db.scalars(select(FinancialScenario).where(FinancialScenario.plan_id == plan_id)))
    return [_scenario_out(s) for s in rows]


@router.post("/plans/{plan_id}/scenarios", response_model=FinancialScenarioOut)
def create_scenario(
    plan_id: UUID,
    body: FinancialScenarioCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> FinancialScenarioOut:
    _check_perm(db, actor, _EDIT_PERM)
    _get_plan_or_404(db, plan_id, tid)
    s = FinancialScenario(id=uuid4(), plan_id=plan_id, **body.model_dump())
    db.add(s)
    db.commit()
    return _scenario_out(s)


@router.patch("/plans/{plan_id}/scenarios/{scenario_id}", response_model=FinancialScenarioOut)
def update_scenario(
    plan_id: UUID,
    scenario_id: UUID,
    body: FinancialScenarioPatch,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> FinancialScenarioOut:
    _check_perm(db, actor, _EDIT_PERM)
    _get_plan_or_404(db, plan_id, tid)
    s = db.scalar(select(FinancialScenario).where(FinancialScenario.id == scenario_id, FinancialScenario.plan_id == plan_id))
    if not s:
        raise AppError("Scenario not found", status_code=404, code="not_found")
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if updates:
        db.execute(update(FinancialScenario).where(FinancialScenario.id == scenario_id).values(**updates))
        db.commit()
        db.refresh(s)
    return _scenario_out(s)


@router.delete("/plans/{plan_id}/scenarios/{scenario_id}", status_code=204)
def delete_scenario(
    plan_id: UUID,
    scenario_id: UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> None:
    _check_perm(db, actor, _EDIT_PERM)
    _get_plan_or_404(db, plan_id, tid)
    db.execute(delete(FinancialScenario).where(FinancialScenario.id == scenario_id, FinancialScenario.plan_id == plan_id))
    db.commit()


# ---- Account lookup (SQL Server Account table) ----

def _fix_str(s) -> str:
    """Fix Vietnamese mojibake: UTF-8 bytes decoded as Latin-1 by ODBC driver."""
    if not s:
        return ""
    if isinstance(s, bytes):
        try:
            return s.decode("utf-8")
        except UnicodeDecodeError:
            return s.decode("latin-1", errors="replace")
    try:
        return s.encode("latin-1").decode("utf-8")
    except (UnicodeDecodeError, UnicodeEncodeError):
        return s


@router.get("/accounts/search", response_model=list[AccountInfo])
def search_accounts(
    q: Annotated[str, Query(min_length=1)],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[AccountInfo]:
    _check_perm(db, actor, _VIEW_PERM)
    sql_conn = _get_sql_conn(db, tid)
    if not sql_conn:
        return []
    try:
        rows = sql_conn.execute(
            "SELECT TOP 20 AccountNumber, AccountName FROM Account "
            "WHERE AccountNumber LIKE ? OR AccountName LIKE ? "
            "ORDER BY AccountNumber",
            f"{q}%", f"%{q}%",
        ).fetchall()
        return [
            AccountInfo(account_number=r.AccountNumber, account_name=_fix_str(r.AccountName))
            for r in rows
        ]
    except Exception:
        return []
    finally:
        sql_conn.close()


@router.get("/accounts/corresponding", response_model=list[CorrespondingAccountInfo])
def list_corresponding_accounts(
    code: Annotated[str, Query(min_length=1)],
    year: int,
    include_children: bool = False,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[CorrespondingAccountInfo]:
    _check_perm(db, actor, _VIEW_PERM)
    sql_conn = _get_sql_conn(db, tid)
    if not sql_conn:
        return []
    try:
        rows = fetch_corresponding_accounts(sql_conn, code, year, include_children)
        return [
            CorrespondingAccountInfo(
                corr_account=_fix_str(r["corr"]), debit=r["debit"], credit=r["credit"]
            )
            for r in rows
        ]
    finally:
        sql_conn.close()


@router.get("/expense-items/tree", response_model=list[ExpenseItemInfo])
def list_expense_items(
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[ExpenseItemInfo]:
    _check_perm(db, actor, _VIEW_PERM)
    sql_conn = _get_sql_conn(db, tid)
    if not sql_conn:
        return []
    try:
        rows = sql_conn.execute(
            "SELECT ExpenseItemID, ExpenseItemCode, ExpenseItemName, ParentID "
            "FROM ExpenseItem "
            "ORDER BY ExpenseItemCode"
        ).fetchall()
        return [
            ExpenseItemInfo(
                id=str(r.ExpenseItemID),
                code=_fix_str(r.ExpenseItemCode),
                name=_fix_str(r.ExpenseItemName),
                parent_id=str(r.ParentID) if r.ParentID else None,
            )
            for r in rows
        ]
    except Exception:
        logger.exception("Failed to load ExpenseItem tree")
        return []
    finally:
        sql_conn.close()


# ---- Helpers ----

def _row_update_vals(row_in) -> dict:
    fmt = row_in.row_format.model_dump() if row_in.row_format else None
    base = {
        "sort_order": row_in.sort_order, "name": row_in.name, "row_format": fmt,
        "flow_type": row_in.flow_type if hasattr(row_in, "flow_type") else None,
    }
    if isinstance(row_in, FinancialDataRowIn):
        plan = row_in.plan
        return {
            **base,
            "account_config": [c.model_dump() for c in row_in.account_config],
            "cost_type": row_in.cost_type,
            "formula": None,
            "plan_formulas": {str(k): v for k, v in row_in.plan_formulas.items()} if row_in.plan_formulas else {},
            "m01": plan.get(1), "m02": plan.get(2), "m03": plan.get(3),
            "m04": plan.get(4), "m05": plan.get(5), "m06": plan.get(6),
            "m07": plan.get(7), "m08": plan.get(8), "m09": plan.get(9),
            "m10": plan.get(10), "m11": plan.get(11), "m12": plan.get(12),
        }
    if isinstance(row_in, FinancialFormulaRowIn):
        return {**base, "formula": row_in.formula, "account_config": None, "cost_type": None,
                "m01": None, "m02": None, "m03": None, "m04": None, "m05": None, "m06": None,
                "m07": None, "m08": None, "m09": None, "m10": None, "m11": None, "m12": None}
    # header
    return {**base, "account_config": None, "formula": None, "cost_type": None,
            "m01": None, "m02": None, "m03": None, "m04": None, "m05": None, "m06": None,
            "m07": None, "m08": None, "m09": None, "m10": None, "m11": None, "m12": None}


def _make_row(row_id: UUID, plan_id: UUID, row_in) -> FinancialPlanRow:
    vals = _row_update_vals(row_in)
    return FinancialPlanRow(id=row_id, plan_id=plan_id, row_type=row_in.row_type, **vals)


def _scenario_out(s: FinancialScenario) -> FinancialScenarioOut:
    return FinancialScenarioOut(
        id=str(s.id), plan_id=str(s.plan_id), name=s.name, base_type=s.base_type,
        adj_revenue=s.adj_revenue, adj_cogs=s.adj_cogs, adj_opex=s.adj_opex,
        adj_fin_income=s.adj_fin_income, adj_fin_expense=s.adj_fin_expense,
    )


# ---- Dashboard ----

_ZERO = Decimal("0")
_HUNDRED = Decimal("100")


def _sum_months(vals: dict, months: list[int]):
    return sum((vals.get(m) or Decimal("0")) for m in months)


def _pct(numerator, denominator):
    if not denominator:
        return Decimal("0")
    return (Decimal(str(numerator)) / Decimal(str(denominator)) * _HUNDRED).quantize(Decimal("0.01"))


@router.get("/dashboard", response_model=DashboardOut)
def get_dashboard(
    from_year: Annotated[int, Query()],
    from_month: Annotated[int, Query(ge=1, le=12)],
    to_year: Annotated[int, Query()],
    to_month: Annotated[int, Query(ge=1, le=12)],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> DashboardOut:
    _check_perm(db, actor, _VIEW_PERM)

    # Chuẩn hoá nếu nhập ngược (Từ > Đến)
    if (from_year, from_month) > (to_year, to_month):
        from_year, from_month, to_year, to_month = to_year, to_month, from_year, from_month

    # Chuỗi (năm, tháng) theo thứ tự thời gian + danh sách tháng trong khoảng của mỗi năm
    periods: list[tuple[int, int]] = []
    months_by_year: dict[int, list[int]] = {}
    for y in range(from_year, to_year + 1):
        m_start = from_month if y == from_year else 1
        m_end = to_month if y == to_year else 12
        for m in range(m_start, m_end + 1):
            periods.append((y, m))
            months_by_year.setdefault(y, []).append(m)

    # Tính rows cho từng năm có kế hoạch (thiếu plan → bỏ qua, coi như 0)
    sql_conn = _get_sql_conn(db, tid)
    computed_by_year: dict[int, list[dict]] = {}
    try:
        for y in months_by_year:
            plan = db.scalar(
                select(FinancialPlan).where(
                    FinancialPlan.tenant_id == str(tid),
                    FinancialPlan.year == y,
                )
            )
            if plan is None:
                computed_by_year[y] = []
                continue
            db_rows = list(db.scalars(select(FinancialPlanRow).where(FinancialPlanRow.plan_id == plan.id)))
            try:
                computed_by_year[y] = compute_rows(db_rows, y, sql_conn)
            except Exception:
                computed_by_year[y] = compute_rows(db_rows, y, None)
    finally:
        if sql_conn:
            sql_conn.close()

    # Gộp các flow rows cùng (flow_type, name) qua các năm; tổng chỉ tính tháng trong khoảng
    def _collect(flow: str) -> list[FlowRowSummary]:
        agg: dict[str, dict] = {}
        order: list[str] = []
        for y, rows in computed_by_year.items():
            for r in rows:
                if r.get("flow_type") != flow:
                    continue
                name = r["name"]
                a = agg.get(name)
                if a is None:
                    a = agg[name] = {"plan": {}, "actual": {}, "p_total": Decimal("0"), "a_total": Decimal("0")}
                    order.append(name)
                for m in months_by_year[y]:
                    pv = r["plan"].get(m) or Decimal("0")
                    av = r["actual"].get(m) or Decimal("0")
                    a["plan"][m] = (a["plan"].get(m) or Decimal("0")) + pv
                    a["actual"][m] = (a["actual"].get(m) or Decimal("0")) + av
                    a["p_total"] += pv
                    a["a_total"] += av
        out = []
        for name in order:
            a = agg[name]
            out.append(FlowRowSummary(
                name=name,
                plan=a["plan"],
                actual=a["actual"],
                plan_total=a["p_total"],
                actual_total=a["a_total"],
                achievement_pct=_pct(a["a_total"], a["p_total"]),
            ))
        return out

    thu_summaries = _collect("thu")
    chi_summaries = _collect("chi")

    # Điểm theo từng (năm, tháng) cho biểu đồ
    monthly: list[MonthlyFlowPoint] = []
    for y, m in periods:
        rows = computed_by_year.get(y, [])
        tp = sum((r["plan"].get(m) or Decimal("0")) for r in rows if r.get("flow_type") == "thu")
        ta = sum((r["actual"].get(m) or Decimal("0")) for r in rows if r.get("flow_type") == "thu")
        cp = sum((r["plan"].get(m) or Decimal("0")) for r in rows if r.get("flow_type") == "chi")
        ca = sum((r["actual"].get(m) or Decimal("0")) for r in rows if r.get("flow_type") == "chi")
        monthly.append(MonthlyFlowPoint(
            year=y, month=m, thu_plan=tp, thu_actual=ta,
            chi_plan=cp, chi_actual=ca,
            net_plan=tp - cp, net_actual=ta - ca,
        ))

    total_thu_plan = sum((s.plan_total for s in thu_summaries), Decimal("0"))
    total_thu_actual = sum((s.actual_total for s in thu_summaries), Decimal("0"))
    total_chi_plan = sum((s.plan_total for s in chi_summaries), Decimal("0"))
    total_chi_actual = sum((s.actual_total for s in chi_summaries), Decimal("0"))

    return DashboardOut(
        plan_id="",
        thu_rows=thu_summaries,
        chi_rows=chi_summaries,
        total_thu_plan=total_thu_plan,
        total_thu_actual=total_thu_actual,
        total_chi_plan=total_chi_plan,
        total_chi_actual=total_chi_actual,
        net_plan=total_thu_plan - total_chi_plan,
        net_actual=total_thu_actual - total_chi_actual,
        monthly=monthly,
    )


# ---- Break-even ----

@router.get("/breakeven", response_model=BreakEvenOut)
def get_breakeven(
    plan_id: Annotated[UUID, Query()],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> BreakEvenOut:
    _check_perm(db, actor, _VIEW_PERM)
    _get_plan_or_404(db, plan_id, tid)

    db_rows = list(db.scalars(select(FinancialPlanRow).where(FinancialPlanRow.plan_id == plan_id)))
    sql_conn = _get_sql_conn(db, tid)
    try:
        computed = compute_rows(db_rows, _get_plan_or_404(db, plan_id, tid).year, sql_conn)
    except Exception:
        computed = compute_rows(db_rows, _get_plan_or_404(db, plan_id, tid).year, None)
    finally:
        if sql_conn:
            sql_conn.close()

    all_months = list(range(1, 13))

    # Revenue = aggregate of ALL rows tagged flow_type="thu"
    thu_rows = [r for r in computed if r.get("flow_type") == "thu"]
    fc_rows = [r for r in computed if r.get("cost_type") == "fixed" and r["row_type"] == "data"]
    vc_rows = [r for r in computed if r.get("cost_type") == "variable" and r["row_type"] == "data"]

    has_thu = len(thu_rows) > 0

    def _thu_month(m: int, field: str) -> Decimal:
        return sum((r[field].get(m) or Decimal("0")) for r in thu_rows)

    fc_annual = sum(_sum_months(r["plan"], all_months) for r in fc_rows)
    vc_annual = sum(_sum_months(r["plan"], all_months) for r in vc_rows)
    revenue_annual = sum(_sum_months(r["plan"], all_months) for r in thu_rows)

    vc_ratio = (vc_annual / revenue_annual).quantize(Decimal("0.0001")) if revenue_annual > 0 else Decimal("0")
    denominator = Decimal("1") - vc_ratio
    bep = (fc_annual / denominator).quantize(Decimal("0.01")) if denominator > 0 else Decimal("0")

    actual_ytd = sum(_sum_months(r["actual"], all_months) for r in thu_rows)
    mos_pct = _pct(actual_ytd - bep, actual_ytd) if actual_ytd > 0 else None

    if not has_thu:
        status = "no_data"
    elif actual_ytd >= bep and actual_ytd > 0:
        status = "achieved"
    else:
        status = "not_achieved"

    cum_plan = Decimal("0")
    cum_actual = Decimal("0")
    cum_fc = Decimal("0")
    cumulative: list[BreakEvenMonthPoint] = []
    for m in all_months:
        rp = _thu_month(m, "plan")
        ra = _thu_month(m, "actual")
        cum_plan += rp
        cum_actual += ra
        # Cumulative break-even: fixed cost accrued through month m / contribution
        # margin ratio. Rises monthly and converges to the annual BEP at month 12.
        cum_fc += sum((r["plan"].get(m) or Decimal("0")) for r in fc_rows)
        bep_m = (cum_fc / denominator).quantize(Decimal("0.01")) if denominator > 0 else Decimal("0")
        cumulative.append(BreakEvenMonthPoint(
            month=m, revenue_plan=rp, revenue_actual=ra,
            cumulative_plan=cum_plan, cumulative_actual=cum_actual, bep=bep_m,
        ))

    total_fc = fc_annual or Decimal("1")
    total_vc = vc_annual or Decimal("1")
    fc_breakdown = [
        CostBreakdownItem(name=r["name"], amount=_sum_months(r["plan"], all_months),
                          pct=_pct(_sum_months(r["plan"], all_months), total_fc))
        for r in fc_rows
    ]
    vc_breakdown = [
        CostBreakdownItem(name=r["name"], amount=_sum_months(r["plan"], all_months),
                          pct=_pct(_sum_months(r["plan"], all_months), total_vc))
        for r in vc_rows
    ]

    sensitivity = []
    for adj in [-30, -20, -10, 0, 10, 20, 30]:
        adj_dec = Decimal(str(adj)) / _HUNDRED
        fc_adj = fc_annual * (Decimal("1") + adj_dec)
        bep_adj = (fc_adj / denominator).quantize(Decimal("0.01")) if denominator > 0 else Decimal("0")
        sensitivity.append(SensitivityRow(fc_adj_pct=adj, bep=bep_adj))

    return BreakEvenOut(
        plan_id=str(plan_id),
        bep=bep,
        mos_pct=mos_pct,
        actual_ytd=actual_ytd,
        status=status,
        fc_annual=fc_annual,
        vc_annual=vc_annual,
        vc_ratio=vc_ratio,
        cumulative_monthly=cumulative,
        fc_breakdown=fc_breakdown,
        vc_breakdown=vc_breakdown,
        sensitivity=sensitivity,
    )
