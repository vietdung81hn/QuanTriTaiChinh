from __future__ import annotations

import csv as csvlib
import io
import logging
from contextlib import contextmanager
from datetime import date
from decimal import Decimal
from typing import Annotated, Generator
from uuid import UUID

from fastapi import APIRouter, Depends, File, Query, UploadFile
from sqlalchemy import and_, delete, func, or_, select, update
from sqlalchemy.orm import Session

from app.audit import hooks as audit
from app.auth.dependencies import get_current_user
from app.core.errors import AppError
from app.datasources.repository import DatasourceRepository
from app.datasources.sqlserver import SqlServerConnectionConfig, build_connection_string
from app.db.context import set_app_context
from app.db.session import get_db
from app.marketing import datasets as mkt_datasets
from app.marketing.forecast import forecast_all_scenarios, forecast_series
from app.marketing.models import (
    AppMonthlyPerformance,
    AppPortfolio,
    MarketingCampaign,
    MarketingScenario,
    ScenarioLine,
)
from app.marketing.schemas import (
    AppPortfolioCreate,
    AppPortfolioOut,
    AppPortfolioUpdate,
    BaselineCreate,
    BaselinePlanOut,
    BaselinePlanRow,
    CampaignCreate,
    CampaignOut,
    CampaignUpdate,
    ForecastOut,
    ImportPreviewOut,
    KpiCheckpointOut,
    KpiCheckpointUpsert,
    PerformanceOut,
    PerformanceUpsert,
    ScenarioActivateRequest,
    ScenarioActivateResult,
    ScenarioCloneRequest,
    ScenarioComparisonOut,
    ScenarioCreate,
    ScenarioLineOut,
    ScenarioLineUpsert,
    ScenarioOut,
    ScenarioUpdate,
)
from app.marketing.service import (
    activate_scenario,
    bulk_upsert_scenario_lines,
    clear_baseline_flag,
    clone_scenario,
    compare_scenarios,
    compute_perf_fields,
    compute_record_pnl,
    create_scenario,
    delete_checkpoint,
    delete_scenario,
    get_app_analytics,
    get_baseline_plan_rows,
    get_portfolio_overview,
    get_portfolio_pnl_rollup,
    get_scenario,
    list_checkpoints,
    list_scenario_lines,
    list_scenarios,
    snapshot_baseline_from_plan,
    update_scenario,
    upsert_checkpoint,
)
from app.rbac.service import RbacService
from app.security.secrets import StoredSecret, get_secret_provider
from app.users.models import User

logger = logging.getLogger(__name__)

router = APIRouter(tags=["marketing"])

_VIEW_PERM = "marketing.view"
_EDIT_PERM = "marketing.edit"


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
    except AppError:
        raise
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


def _check(db: Session, actor: User, perm: str) -> None:
    if not RbacService(db).has_permission(actor, perm):
        raise AppError("Forbidden", status_code=403, code="forbidden")


def _app_or_404(db: Session, app_id: UUID, tid: UUID) -> AppPortfolio:
    app = db.scalar(
        select(AppPortfolio).where(
            AppPortfolio.id == str(app_id),
            AppPortfolio.tenant_id == str(tid),
        )
    )
    if not app:
        raise AppError("App not found", status_code=404, code="not_found")
    return app


# ── App Portfolio ─────────────────────────────────────────────────────────────

@router.get("/apps", response_model=list[AppPortfolioOut])
def list_apps(
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[AppPortfolioOut]:
    _check(db, actor, _VIEW_PERM)
    apps = db.scalars(
        select(AppPortfolio)
        .where(AppPortfolio.tenant_id == str(tid))
        .order_by(AppPortfolio.code)
    ).all()
    return [AppPortfolioOut.model_validate(a) for a in apps]


@router.post("/apps", response_model=AppPortfolioOut, status_code=201)
def create_app(
    body: AppPortfolioCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> AppPortfolioOut:
    _check(db, actor, _EDIT_PERM)
    existing = db.scalar(
        select(AppPortfolio).where(
            AppPortfolio.tenant_id == str(tid),
            AppPortfolio.code == body.code,
        )
    )
    if existing:
        raise AppError("App code already exists", status_code=409, code="conflict")
    app = AppPortfolio(tenant_id=str(tid), **body.model_dump())
    db.add(app)
    db.flush()
    audit.marketing_app_created(db, tenant_id=tid, actor_user_id=actor.id, target_id=app.id, code=app.code)
    out = AppPortfolioOut.model_validate(app)
    db.commit()
    return out


@router.put("/apps/{app_id}", response_model=AppPortfolioOut)
def update_app(
    app_id: UUID,
    body: AppPortfolioUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> AppPortfolioOut:
    _check(db, actor, _EDIT_PERM)
    app = _app_or_404(db, app_id, tid)
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(app, field, value)
    db.flush()
    out = AppPortfolioOut.model_validate(app)
    db.commit()
    return out


# ── SQL Server Inventory Lookup ───────────────────────────────────────────────

@router.get("/inventory-categories")
def list_inventory_categories(
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[dict]:
    _check(db, actor, _VIEW_PERM)
    with _get_conn(db, tid) as conn:
        try:
            return mkt_datasets.fetch_inventory_categories(conn)
        except AppError:
            raise
        except Exception as exc:
            detail = str(exc).split("\n")[0][:300]
            logger.error("fetch_inventory_categories failed: %s", detail)
            raise AppError(
                f"Truy vấn bảng InventoryItemCategory thất bại: {detail}",
                status_code=502,
                code="datasource_query_failed",
            ) from None


@router.get("/inventory-items")
def list_inventory_items(
    category_id: str = Query(...),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[dict]:
    _check(db, actor, _VIEW_PERM)
    with _get_conn(db, tid) as conn:
        try:
            return mkt_datasets.fetch_inventory_items(conn, category_id)
        except AppError:
            raise
        except Exception as exc:
            detail = str(exc).split("\n")[0][:300]
            logger.error("fetch_inventory_items failed: %s", detail)
            raise AppError(
                f"Truy vấn bảng InventoryItem thất bại: {detail}",
                status_code=502,
                code="datasource_query_failed",
            ) from None


# ── Monthly Performance ────────────────────────────────────────────────────────

@router.get("/performance", response_model=list[PerformanceOut])
def list_performance(
    year: int = Query(...),
    month: int = Query(...),
    currency: str = Query("vnd"),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[PerformanceOut]:
    _check(db, actor, _VIEW_PERM)
    app_ids = [
        str(a.id) for a in
        db.scalars(select(AppPortfolio).where(AppPortfolio.tenant_id == str(tid))).all()
    ]
    rows = db.scalars(
        select(AppMonthlyPerformance).where(
            and_(
                AppMonthlyPerformance.app_id.in_(app_ids),
                AppMonthlyPerformance.year == year,
                AppMonthlyPerformance.month == month,
            )
        )
    ).all()
    use_oc = currency == "oc"
    result = []
    for r in rows:
        fields = compute_perf_fields(r.revenue_actual, r.revenue_plan, r.spend_actual)
        pnl = compute_record_pnl(r, use_oc)
        out = PerformanceOut.model_validate(r)
        out.kpi_pct = fields["kpi_pct"]
        out.romi = fields["romi"]
        out.kpi_status = fields["kpi_status"]
        out.apple_fee_amount = pnl["apple_fee_amount"]
        out.tax_amount = pnl["tax_amount"]
        out.gross_profit = pnl["gross_profit"]
        out.net_profit = pnl["net_profit"]
        result.append(out)
    return result


@router.get("/performance/from-accounting")
def get_accounting_data(
    app_id: UUID = Query(...),
    year: int = Query(...),
    currency: str = Query("vnd"),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> dict:
    _check(db, actor, _VIEW_PERM)
    app = _app_or_404(db, app_id, tid)
    if not app.inventory_item_code:
        raise AppError(
            "App chưa gán mã vật tư kế toán. Vui lòng chọn vật tư trong tab Nhập liệu.",
            status_code=422,
            code="inventory_item_code_not_set",
        )
    use_oc = currency == "oc"
    with _get_conn(db, tid) as conn:
        try:
            spend = mkt_datasets.fetch_spend_from_accounting(conn, app.inventory_item_code, year, use_oc)
            revenue = mkt_datasets.fetch_revenue_from_accounting(conn, app.inventory_item_code, year, use_oc)
        except AppError:
            raise
        except Exception as exc:
            detail = str(exc).split("\n")[0][:300]
            logger.error("fetch_accounting failed item=%s year=%s: %s", app.inventory_item_code, year, detail)
            raise AppError(
                f"Truy vấn dữ liệu kế toán thất bại: {detail}",
                status_code=502,
                code="datasource_query_failed",
            ) from None
    months = set(spend) | set(revenue)
    return {
        "year": year,
        "currency": currency,
        "monthly": {
            str(m): {"revenue": str(revenue.get(m, 0)), "spend": str(spend.get(m, 0))}
            for m in months
        },
    }


@router.get("/performance/{app_id}", response_model=list[PerformanceOut])
def get_app_performance(
    app_id: UUID,
    currency: str = Query("vnd"),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[PerformanceOut]:
    _check(db, actor, _VIEW_PERM)
    _app_or_404(db, app_id, tid)
    rows = db.scalars(
        select(AppMonthlyPerformance)
        .where(AppMonthlyPerformance.app_id == str(app_id))
        .order_by(AppMonthlyPerformance.year, AppMonthlyPerformance.month)
    ).all()
    use_oc = currency == "oc"
    result = []
    for r in rows:
        fields = compute_perf_fields(r.revenue_actual, r.revenue_plan, r.spend_actual)
        pnl = compute_record_pnl(r, use_oc)
        out = PerformanceOut.model_validate(r)
        out.kpi_pct = fields["kpi_pct"]
        out.romi = fields["romi"]
        out.kpi_status = fields["kpi_status"]
        out.apple_fee_amount = pnl["apple_fee_amount"]
        out.tax_amount = pnl["tax_amount"]
        out.gross_profit = pnl["gross_profit"]
        out.net_profit = pnl["net_profit"]
        result.append(out)
    return result


@router.delete("/performance/{app_id}/{year}/{month}", status_code=204)
def delete_performance_record(
    app_id: UUID,
    year: int,
    month: int,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> None:
    _check(db, actor, _EDIT_PERM)
    _app_or_404(db, app_id, tid)
    db.execute(
        delete(AppMonthlyPerformance).where(
            AppMonthlyPerformance.app_id == str(app_id),
            AppMonthlyPerformance.year == year,
            AppMonthlyPerformance.month == month,
        )
    )
    db.commit()


@router.post("/performance/import", response_model=ImportPreviewOut)
async def import_performance_preview(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> ImportPreviewOut:
    """Parse uploaded xlsx/csv and return a preview. Does NOT commit — call /bulk to confirm."""
    _check(db, actor, _EDIT_PERM)
    content = await file.read()
    filename = (file.filename or "").lower()

    # Build app code → UUID map for this tenant
    apps_q = db.scalars(select(AppPortfolio).where(AppPortfolio.tenant_id == str(tid))).all()
    code_to_id: dict[str, str] = {a.code.strip().upper(): str(a.id) for a in apps_q}

    valid: list[PerformanceUpsert] = []
    errors: list[str] = []
    total_rows = 0

    def _to_dec(v: object) -> Decimal:
        try:
            return Decimal(str(v)) if v not in (None, "", "None") else Decimal("0")
        except Exception:
            return Decimal("0")

    def _to_dec_opt(v: object) -> Decimal | None:
        if v in (None, "", "None"):
            return None
        try:
            return Decimal(str(v))
        except Exception:
            return None

    # Column layouts. New format (14 cols) injects 4 OC columns between VND money and KPI cols.
    # Backward compat: old 10-col files (no OC) detected via header.
    OLD_FMT = {
        "rev_plan": 3, "rev_actual": 4, "spend_plan": 5, "spend_actual": 6,
        "rev_plan_oc": None, "rev_actual_oc": None, "spend_plan_oc": None, "spend_actual_oc": None,
        "kpi_target": 7, "kpi_actual": 8, "notes": 9,
    }
    NEW_FMT = {
        "rev_plan": 3, "rev_actual": 4, "spend_plan": 5, "spend_actual": 6,
        "rev_plan_oc": 7, "rev_actual_oc": 8, "spend_plan_oc": 9, "spend_actual_oc": 10,
        "kpi_target": 11, "kpi_actual": 12, "notes": 13,
    }

    def _detect_fmt(header_row: list) -> dict:
        cells = [str(c or "").strip().upper() for c in header_row]
        # New format header includes "OC" suffix in cols 7-10
        if len(cells) >= 11 and any("OC" in c for c in cells[7:11]):
            return NEW_FMT
        return OLD_FMT

    def _parse_row(row_idx: int, cols: list, fmt: dict) -> None:
        nonlocal total_rows
        cols = list(cols) + [None] * 14
        if not any(str(c).strip() for c in cols[:7] if c is not None):
            return
        total_rows += 1
        app_code = str(cols[0]).strip().upper() if cols[0] is not None else ""
        if not app_code or app_code not in code_to_id:
            errors.append(f"Dòng {row_idx}: App code '{cols[0]}' không tồn tại")
            return
        try:
            year, month = int(float(str(cols[1]))), int(float(str(cols[2])))
        except (TypeError, ValueError):
            errors.append(f"Dòng {row_idx}: Năm/tháng không hợp lệ ({cols[1]}/{cols[2]})")
            return
        if not (2020 <= year <= 2035) or not (1 <= month <= 12):
            errors.append(f"Dòng {row_idx}: Năm/tháng ngoài giới hạn ({year}/{month})")
            return

        def _at(key: str):
            idx = fmt[key]
            return cols[idx] if idx is not None else None

        try:
            kpi_target_v = _at("kpi_target")
            kpi_actual_v = _at("kpi_actual")
            notes_v = _at("notes")
            kpi_target = int(float(str(kpi_target_v))) if kpi_target_v not in (None, "", "None") else None
            kpi_actual = int(float(str(kpi_actual_v))) if kpi_actual_v not in (None, "", "None") else None
            notes_val = str(notes_v).strip() if notes_v not in (None, "", "None") else None
            valid.append(PerformanceUpsert(
                app_id=UUID(code_to_id[app_code]),
                year=year, month=month,
                revenue_plan=_to_dec(_at("rev_plan")),
                revenue_actual=_to_dec(_at("rev_actual")),
                spend_plan=_to_dec(_at("spend_plan")),
                spend_actual=_to_dec(_at("spend_actual")),
                revenue_plan_oc=_to_dec_opt(_at("rev_plan_oc")),
                revenue_actual_oc=_to_dec_opt(_at("rev_actual_oc")),
                spend_plan_oc=_to_dec_opt(_at("spend_plan_oc")),
                spend_actual_oc=_to_dec_opt(_at("spend_actual_oc")),
                kpi_target_days=kpi_target,
                kpi_actual_days=kpi_actual,
                notes=notes_val,
            ))
        except Exception as exc:
            errors.append(f"Dòng {row_idx}: Lỗi xử lý — {exc}")

    if filename.endswith(".csv"):
        text = content.decode("utf-8-sig", errors="replace")
        reader = csvlib.reader(io.StringIO(text))
        rows = list(reader)
        fmt = _detect_fmt(rows[0]) if rows else OLD_FMT
        for row_idx, row in enumerate(rows, start=1):
            if row_idx == 1:
                continue  # skip header
            _parse_row(row_idx, row, fmt)
    else:
        try:
            import openpyxl
            wb = openpyxl.load_workbook(io.BytesIO(content), data_only=True)
            ws = wb.active
        except Exception:
            raise AppError("File không hợp lệ hoặc không đúng định dạng xlsx", status_code=400, code="invalid_file")
        all_rows = list(ws.iter_rows(values_only=True))
        fmt = _detect_fmt(list(all_rows[0])) if all_rows else OLD_FMT
        for row_idx, row in enumerate(all_rows[1:], start=2):
            _parse_row(row_idx, list(row), fmt)

    return ImportPreviewOut(valid=valid, errors=errors, total_rows=total_rows)


@router.post("/performance/bulk", status_code=204)
def bulk_upsert_performance(
    items: list[PerformanceUpsert],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> None:
    _check(db, actor, _EDIT_PERM)
    app_ids_allowed = {
        str(a.id) for a in
        db.scalars(select(AppPortfolio).where(AppPortfolio.tenant_id == str(tid))).all()
    }
    for item in items:
        if str(item.app_id) not in app_ids_allowed:
            raise AppError(f"App {item.app_id} not found", status_code=404, code="not_found")
        existing = db.scalar(
            select(AppMonthlyPerformance).where(
                AppMonthlyPerformance.app_id == str(item.app_id),
                AppMonthlyPerformance.year == item.year,
                AppMonthlyPerformance.month == item.month,
            )
        )
        if existing:
            for field, value in item.model_dump(exclude={"app_id", "year", "month"}).items():
                if value is not None:
                    setattr(existing, field, value)
        else:
            db.add(AppMonthlyPerformance(**{**item.model_dump(), "app_id": str(item.app_id)}))
    audit.marketing_bulk_import(db, tenant_id=tid, actor_user_id=actor.id, count=len(items))
    db.commit()


# ── KPI Checkpoints (bi-weekly) ───────────────────────────────────────────────

@router.get("/checkpoints/{app_id}", response_model=list[KpiCheckpointOut])
def list_app_checkpoints(
    app_id: UUID,
    year: Annotated[int | None, Query()] = None,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[KpiCheckpointOut]:
    _check(db, actor, _VIEW_PERM)
    _app_or_404(db, app_id, tid)
    return [KpiCheckpointOut.model_validate(c) for c in list_checkpoints(db, app_id, year)]


@router.post("/checkpoints", response_model=KpiCheckpointOut, status_code=201)
def upsert_app_checkpoint(
    body: KpiCheckpointUpsert,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> KpiCheckpointOut:
    _check(db, actor, _EDIT_PERM)
    result = upsert_checkpoint(
        db,
        app_id=body.app_id,
        year=body.year,
        month=body.month,
        cutoff_day=body.cutoff_day,
        actual_value=body.actual_value,
        actual_value_oc=body.actual_value_oc,
        plan_per_day=body.plan_per_day,
        note=body.note,
        tenant_id=tid,
    )
    if result is None:
        raise AppError("App not found", status_code=404, code="not_found")
    audit.marketing_checkpoint_upserted(
        db,
        tenant_id=tid,
        actor_user_id=actor.id,
        target_id=UUID(result["id"]),
        app_id=body.app_id,
        year=body.year,
        month=body.month,
        cutoff_day=body.cutoff_day,
    )
    db.commit()
    return KpiCheckpointOut.model_validate(result)


@router.delete("/checkpoints/{checkpoint_id}", status_code=204)
def delete_app_checkpoint(
    checkpoint_id: UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> None:
    _check(db, actor, _EDIT_PERM)
    if not delete_checkpoint(db, checkpoint_id, tid):
        raise AppError("Checkpoint not found", status_code=404, code="not_found")
    audit.marketing_checkpoint_deleted(
        db, tenant_id=tid, actor_user_id=actor.id, target_id=checkpoint_id
    )
    db.commit()


# ── Scenarios (named plan versions) ───────────────────────────────────────────

@router.get("/scenarios", response_model=list[ScenarioOut])
def list_app_scenarios(
    is_baseline: bool | None = Query(None),
    year: int | None = Query(None),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[ScenarioOut]:
    _check(db, actor, _VIEW_PERM)
    return [
        ScenarioOut.model_validate(s)
        for s in list_scenarios(db, tid, is_baseline=is_baseline, year=year)
    ]


@router.post("/scenarios", response_model=ScenarioOut, status_code=201)
def create_app_scenario(
    body: ScenarioCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> ScenarioOut:
    _check(db, actor, _EDIT_PERM)
    sc = create_scenario(
        db,
        tenant_id=tid,
        name=body.name,
        type_=body.type,
        period_start=body.period_start,
        period_end=body.period_end,
    )
    audit.marketing_scenario_created(
        db, tenant_id=tid, actor_user_id=actor.id, target_id=sc.id, name=sc.name, type_=sc.type
    )
    out = ScenarioOut.model_validate(sc)
    db.commit()
    return out


@router.put("/scenarios/{scenario_id}", response_model=ScenarioOut)
def update_app_scenario(
    scenario_id: UUID,
    body: ScenarioUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> ScenarioOut:
    _check(db, actor, _EDIT_PERM)
    changed = body.model_dump(exclude_none=True)
    sc = update_scenario(
        db,
        scenario_id=scenario_id,
        tenant_id=tid,
        name=changed.get("name"),
        type_=changed.get("type"),
        period_start=changed.get("period_start"),
        period_end=changed.get("period_end"),
    )
    if not sc:
        raise AppError("Scenario not found", status_code=404, code="not_found")
    audit.marketing_scenario_updated(
        db, tenant_id=tid, actor_user_id=actor.id, target_id=sc.id, changed={k: str(v) for k, v in changed.items()}
    )
    out = ScenarioOut.model_validate(sc)
    db.commit()
    return out


@router.delete("/scenarios/{scenario_id}", status_code=204)
def delete_app_scenario(
    scenario_id: UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> None:
    _check(db, actor, _EDIT_PERM)
    if not delete_scenario(db, scenario_id, tid):
        raise AppError("Scenario not found", status_code=404, code="not_found")
    audit.marketing_scenario_deleted(
        db, tenant_id=tid, actor_user_id=actor.id, target_id=scenario_id
    )
    db.commit()


@router.get("/scenarios/{scenario_id}/lines", response_model=list[ScenarioLineOut])
def list_app_scenario_lines(
    scenario_id: UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[ScenarioLineOut]:
    _check(db, actor, _VIEW_PERM)
    sc = get_scenario(db, scenario_id, tid)
    if not sc:
        raise AppError("Scenario not found", status_code=404, code="not_found")
    return [ScenarioLineOut.model_validate(line) for line in list_scenario_lines(db, scenario_id)]


@router.post("/scenarios/{scenario_id}/lines/bulk", status_code=204)
def bulk_upsert_app_scenario_lines(
    scenario_id: UUID,
    items: list[ScenarioLineUpsert],
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> None:
    _check(db, actor, _EDIT_PERM)
    sc = get_scenario(db, scenario_id, tid)
    if not sc:
        raise AppError("Scenario not found", status_code=404, code="not_found")
    # Filter to apps owned by this tenant (RLS would reject anyway, but fail-fast is friendlier)
    allowed_app_ids = {
        str(a.id) for a in db.scalars(
            select(AppPortfolio).where(AppPortfolio.tenant_id == str(tid))
        ).all()
    }
    payload = []
    for item in items:
        if str(item.app_id) not in allowed_app_ids:
            raise AppError(f"App {item.app_id} not found", status_code=404, code="not_found")
        payload.append({
            "app_id": item.app_id,
            "year": item.year,
            "month": item.month,
            "revenue_projected": item.revenue_projected,
            "spend_projected": item.spend_projected,
            "growth_factor": item.growth_factor,
        })
    count = bulk_upsert_scenario_lines(db, scenario_id, payload)
    audit.marketing_scenario_lines_bulk_upsert(
        db, tenant_id=tid, actor_user_id=actor.id, target_id=scenario_id, count=count
    )
    db.commit()


@router.post("/scenarios/{scenario_id}/activate", response_model=ScenarioActivateResult)
def activate_app_scenario(
    scenario_id: UUID,
    body: ScenarioActivateRequest,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> ScenarioActivateResult:
    _check(db, actor, _EDIT_PERM)
    result = activate_scenario(db, scenario_id=scenario_id, tenant_id=tid, sync_mode=body.sync_mode)
    if result is None:
        raise AppError("Scenario not found", status_code=404, code="not_found")
    audit.marketing_scenario_activated(
        db,
        tenant_id=tid,
        actor_user_id=actor.id,
        target_id=scenario_id,
        sync_mode=body.sync_mode,
        applied=result["applied_count"],
        inserted=result["inserted_count"],
    )
    db.commit()
    return ScenarioActivateResult.model_validate(result)


@router.post("/scenarios/{scenario_id}/clone", response_model=ScenarioOut, status_code=201)
def clone_app_scenario(
    scenario_id: UUID,
    body: ScenarioCloneRequest,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> ScenarioOut:
    _check(db, actor, _EDIT_PERM)
    sc = clone_scenario(
        db,
        source_id=scenario_id,
        tenant_id=tid,
        new_name=body.new_name,
        period_start=body.period_start,
        period_end=body.period_end,
    )
    if not sc:
        raise AppError("Scenario not found", status_code=404, code="not_found")
    audit.marketing_scenario_cloned(
        db, tenant_id=tid, actor_user_id=actor.id, target_id=sc.id, source_id=scenario_id, new_name=sc.name
    )
    out = ScenarioOut.model_validate(sc)
    db.commit()
    return out


@router.get("/scenarios/compare", response_model=ScenarioComparisonOut)
def compare_app_scenarios(
    ids: str = Query(..., description="Comma-separated scenario UUIDs"),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> ScenarioComparisonOut:
    _check(db, actor, _VIEW_PERM)
    parts = [p.strip() for p in ids.split(",") if p.strip()]
    try:
        scenario_ids = [UUID(p) for p in parts]
    except ValueError:
        raise AppError("Invalid scenario id", status_code=400, code="invalid_input") from None
    if not 1 <= len(scenario_ids) <= 4:
        raise AppError("Select 1–4 scenarios", status_code=400, code="invalid_input")
    return ScenarioComparisonOut.model_validate(compare_scenarios(db, scenario_ids, tid))


# ── Baselines ─────────────────────────────────────────────────────────────────

@router.post("/scenarios/baseline", response_model=ScenarioOut, status_code=201)
def create_baseline_scenario(
    body: BaselineCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> ScenarioOut:
    _check(db, actor, _EDIT_PERM)
    sc = snapshot_baseline_from_plan(
        db, tenant_id=tid, year=body.year, name=body.name, actor_user_id=actor.id
    )
    lines_count = db.scalar(
        select(func.count()).select_from(ScenarioLine).where(ScenarioLine.scenario_id == str(sc.id))
    ) or 0
    audit.marketing_baseline_locked(
        db,
        tenant_id=tid,
        actor_user_id=actor.id,
        target_id=sc.id,
        year=body.year,
        name=body.name,
        lines_count=int(lines_count),
    )
    out = ScenarioOut.model_validate(sc)
    db.commit()
    return out


@router.delete("/scenarios/{scenario_id}/baseline-flag", response_model=ScenarioOut)
def clear_baseline_scenario_flag(
    scenario_id: UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> ScenarioOut:
    _check(db, actor, _EDIT_PERM)
    sc = clear_baseline_flag(db, scenario_id=scenario_id, tenant_id=tid)
    if not sc:
        raise AppError("Scenario not found", status_code=404, code="not_found")
    audit.marketing_baseline_unlocked(
        db, tenant_id=tid, actor_user_id=actor.id, target_id=scenario_id
    )
    out = ScenarioOut.model_validate(sc)
    db.commit()
    return out


@router.get("/performance/baseline", response_model=BaselinePlanOut)
def get_performance_baseline(
    baseline_scenario_id: UUID = Query(...),
    app_id: UUID | None = Query(None),
    year: int | None = Query(None),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> BaselinePlanOut:
    """Trả về danh sách baseline plan rows + metadata scenario, dùng để diff cụm tab phân tích."""
    _check(db, actor, _VIEW_PERM)
    sc = get_scenario(db, baseline_scenario_id, tid)
    if not sc or not sc.is_baseline:
        raise AppError("Baseline scenario not found", status_code=404, code="not_found")
    rows = get_baseline_plan_rows(
        db,
        tenant_id=tid,
        scenario_id=baseline_scenario_id,
        app_id=app_id,
        year=year,
    )
    return BaselinePlanOut(
        scenario=ScenarioOut.model_validate(sc),
        rows=[BaselinePlanRow.model_validate(r) for r in rows],
    )


# ── Campaigns ─────────────────────────────────────────────────────────────────

@router.get("/campaigns", response_model=list[CampaignOut])
def list_campaigns(
    app_id: Annotated[UUID | None, Query()] = None,
    status: Annotated[str | None, Query()] = None,
    currency: str = Query("vnd"),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[CampaignOut]:
    _check(db, actor, _VIEW_PERM)
    use_oc = currency == "oc"
    q = select(MarketingCampaign, AppPortfolio.code).join(
        AppPortfolio, MarketingCampaign.app_id == AppPortfolio.id
    ).where(MarketingCampaign.tenant_id == str(tid))
    if app_id:
        q = q.where(MarketingCampaign.app_id == str(app_id))
    if status:
        q = q.where(MarketingCampaign.status == status)
    q = q.order_by(MarketingCampaign.start_date.desc())
    rows = db.execute(q).all()

    def _v(camp: MarketingCampaign, base: str) -> Decimal:
        if use_oc:
            v = getattr(camp, f"{base}_oc", None)
            return v if v is not None else Decimal("0")
        return getattr(camp, base) or Decimal("0")

    result = []
    q2 = Decimal("0.01")
    for camp, code in rows:
        out = CampaignOut.model_validate(camp)
        out.app_code = code
        budget = _v(camp, "budget_plan")
        spend = _v(camp, "spend_actual")
        revenue = _v(camp, "revenue_target")
        if budget > 0:
            out.budget_utilization_pct = (spend / budget * 100).quantize(q2)
        if spend > 0:
            out.romi = (revenue / spend).quantize(q2)
        result.append(out)
    return result


@router.post("/campaigns", response_model=CampaignOut, status_code=201)
def create_campaign(
    body: CampaignCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> CampaignOut:
    _check(db, actor, _EDIT_PERM)
    _app_or_404(db, body.app_id, tid)
    camp = MarketingCampaign(tenant_id=str(tid), **{**body.model_dump(), "app_id": str(body.app_id)})
    db.add(camp)
    db.flush()
    app = db.scalar(select(AppPortfolio).where(AppPortfolio.id == str(body.app_id)))
    app_code = app.code if app else ""
    audit.marketing_campaign_created(db, tenant_id=tid, actor_user_id=actor.id, target_id=camp.id, app_code=app_code)
    out = CampaignOut.model_validate(camp)
    out.app_code = app_code or None
    db.commit()
    return out


@router.put("/campaigns/{campaign_id}", response_model=CampaignOut)
def update_campaign(
    campaign_id: UUID,
    body: CampaignUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> CampaignOut:
    _check(db, actor, _EDIT_PERM)
    camp = db.scalar(
        select(MarketingCampaign).where(
            MarketingCampaign.id == str(campaign_id),
            MarketingCampaign.tenant_id == str(tid),
        )
    )
    if not camp:
        raise AppError("Campaign not found", status_code=404, code="not_found")
    old_status = camp.status
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(camp, field, value)
    new_status = camp.status
    db.flush()
    if new_status != old_status:
        audit.marketing_campaign_status_changed(
            db, tenant_id=tid, actor_user_id=actor.id, target_id=camp.id,
            old_status=old_status, new_status=new_status,
        )
    out = CampaignOut.model_validate(camp)
    app = db.scalar(select(AppPortfolio).where(AppPortfolio.id == camp.app_id))
    out.app_code = app.code if app else None
    db.commit()
    return out


# ── Analytics ─────────────────────────────────────────────────────────────────

@router.get("/analytics/portfolio")
def portfolio_overview(
    year: int = Query(...),
    month: int = Query(...),
    currency: str = Query("vnd"),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> dict:
    _check(db, actor, _VIEW_PERM)
    return get_portfolio_overview(db, tid, year, month, currency)


@router.get("/analytics/portfolio-pnl")
def portfolio_pnl_rollup(
    year: int = Query(...),
    month: int = Query(...),
    periods: int = Query(default=15, ge=1, le=36),
    currency: str = Query("vnd"),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> dict:
    """Sheet4-style P&L roll-up across `periods` months ending at (year, month)."""
    _check(db, actor, _VIEW_PERM)
    return get_portfolio_pnl_rollup(db, tid, year, month, periods, currency)


@router.get("/analytics/app/{app_id}")
def app_analytics(
    app_id: UUID,
    year: int = Query(...),
    currency: str = Query("vnd"),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> dict:
    _check(db, actor, _VIEW_PERM)
    _app_or_404(db, app_id, tid)
    return get_app_analytics(db, app_id, year, currency)


# ── Forecast ──────────────────────────────────────────────────────────────────

@router.get("/forecast/{app_id}")
def forecast_app(
    app_id: UUID,
    periods: int = Query(default=7, ge=1, le=24),
    scenario: str = Query(default="base"),
    currency: str = Query("vnd"),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> dict:
    _check(db, actor, _VIEW_PERM)
    _app_or_404(db, app_id, tid)

    today = date.today()
    rows = db.scalars(
        select(AppMonthlyPerformance)
        .where(
            AppMonthlyPerformance.app_id == str(app_id),
            or_(
                AppMonthlyPerformance.year < today.year,
                and_(
                    AppMonthlyPerformance.year == today.year,
                    AppMonthlyPerformance.month <= today.month,
                ),
            ),
        )
        .order_by(AppMonthlyPerformance.year, AppMonthlyPerformance.month)
    ).all()

    if not rows:
        raise AppError("No performance data available", status_code=404, code="not_found")

    use_oc = currency == "oc"
    def _val(r):
        if use_oc:
            v = r.revenue_actual_oc
            from decimal import Decimal as _D
            return v if v is not None else _D("0")
        return r.revenue_actual

    history_vals = [_val(r) for r in rows]
    history_pts = [{"year": r.year, "month": r.month, "value": float(_val(r))} for r in rows]

    last_row = rows[-1]
    try:
        all_scenarios = forecast_all_scenarios(history_vals, periods, last_row.year, last_row.month)
        forecast_pts = all_scenarios.get(scenario, [])
    except ValueError as e:
        raise AppError(str(e), status_code=422, code="insufficient_data") from None

    return {
        "app_id": str(app_id),
        "scenario": scenario,
        "history": history_pts,
        "forecast": forecast_pts,
        "scenarios": all_scenarios,
    }


@router.get("/forecast/portfolio/summary")
def forecast_portfolio(
    periods: int = Query(default=7, ge=1, le=24),
    currency: str = Query("vnd"),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> dict:
    _check(db, actor, _VIEW_PERM)
    apps = db.scalars(
        select(AppPortfolio).where(AppPortfolio.tenant_id == str(tid))
    ).all()

    portfolio_scenarios: dict[str, dict[tuple[int, int], float]] = {
        s: {} for s in ("base", "safe", "light_growth", "aggressive")
    }

    today = date.today()
    use_oc = currency == "oc"
    for app in apps:
        rows = db.scalars(
            select(AppMonthlyPerformance)
            .where(
                AppMonthlyPerformance.app_id == str(app.id),
                or_(
                    AppMonthlyPerformance.year < today.year,
                    and_(
                        AppMonthlyPerformance.year == today.year,
                        AppMonthlyPerformance.month <= today.month,
                    ),
                ),
            )
            .order_by(AppMonthlyPerformance.year, AppMonthlyPerformance.month)
        ).all()
        if len(rows) < 12:
            continue

        history_vals = [
            (r.revenue_actual_oc if r.revenue_actual_oc is not None else Decimal("0")) if use_oc else r.revenue_actual
            for r in rows
        ]
        last = rows[-1]
        try:
            scenarios = forecast_all_scenarios(history_vals, periods, last.year, last.month)
        except Exception:
            continue

        for sc, pts in scenarios.items():
            for pt in pts:
                key = (pt["year"], pt["month"])
                portfolio_scenarios[sc][key] = portfolio_scenarios[sc].get(key, 0.0) + float(pt["value"])

    result: dict[str, list[dict]] = {}
    for sc, ym_map in portfolio_scenarios.items():
        result[sc] = [
            {"year": y, "month": m, "value": round(v, 2)}
            for (y, m), v in sorted(ym_map.items())
        ]

    return {"scenarios": result, "periods": periods}
