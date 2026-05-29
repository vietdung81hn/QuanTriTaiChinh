from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Optional
from uuid import UUID

from sqlalchemy import select, func, and_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.marketing.models import (
    AppKpiCheckpoint,
    AppMonthlyPerformance,
    AppPortfolio,
    MarketingScenario,
    ScenarioLine,
)
from app.marketing.forecast import classify_bcg, kpi_status


def _safe_div(a: Decimal, b: Decimal) -> Optional[Decimal]:
    if not b or b == 0:
        return None
    return (a / b).quantize(Decimal("0.01"))


def _amt(r: AppMonthlyPerformance, base: str, use_oc: bool) -> Decimal:
    """Read a money column (VND default, OC variant when use_oc). NULL OC → 0."""
    if use_oc:
        val = getattr(r, f"{base}_oc", None)
        return val if val is not None else Decimal("0")
    return getattr(r, base)


def compute_perf_fields(rev_actual: Decimal, rev_plan: Decimal, spend: Decimal) -> dict:
    kpi_pct = _safe_div(rev_actual * 100, rev_plan) if rev_plan else None
    romi = _safe_div(rev_actual, spend) if spend else None
    return {
        "kpi_pct": kpi_pct,
        "romi": romi,
        "kpi_status": kpi_status(kpi_pct),
    }


_Q2 = Decimal("0.01")


def compute_pnl_fields(
    rev_actual: Decimal,
    spend: Decimal,
    apple_fee_pct: Decimal | None,
    tax_pct: Decimal | None,
    cost_operate: Decimal,
) -> dict:
    """P&L decomposition following the Sheet4 model from Marketting.xlsx:

        apple_fee = revenue × apple_fee_pct   (NULL pct → 0)
        tax       = revenue × tax_pct         (NULL pct → 0)
        gp        = revenue − spend
        np        = gp − apple_fee − tax − cost_operate
    """
    fee = (rev_actual * apple_fee_pct).quantize(_Q2) if apple_fee_pct else Decimal("0")
    tax = (rev_actual * tax_pct).quantize(_Q2) if tax_pct else Decimal("0")
    gp = (rev_actual - spend).quantize(_Q2)
    np = (gp - fee - tax - (cost_operate or Decimal("0"))).quantize(_Q2)
    return {
        "apple_fee_amount": fee,
        "tax_amount": tax,
        "gross_profit": gp,
        "net_profit": np,
    }


def compute_record_pnl(r: AppMonthlyPerformance, use_oc: bool) -> dict:
    """Compute P&L for one performance record using the requested currency."""
    return compute_pnl_fields(
        _amt(r, "revenue_actual", use_oc),
        _amt(r, "spend_actual", use_oc),
        r.apple_fee_pct,
        r.tax_pct,
        _amt(r, "cost_operate", use_oc),
    )


def get_portfolio_overview(db: Session, tenant_id: UUID, year: int, month: int, currency: str = "vnd") -> dict:
    use_oc = currency == "oc"
    # All apps for this tenant
    apps = db.scalars(
        select(AppPortfolio).where(AppPortfolio.tenant_id == str(tenant_id))
    ).all()
    app_ids = [str(a.id) for a in apps]
    app_by_id = {str(a.id): a for a in apps}

    if not app_ids:
        return _empty_overview(year, month)

    # Current month performance
    cur_rows = db.scalars(
        select(AppMonthlyPerformance).where(
            and_(
                AppMonthlyPerformance.app_id.in_(app_ids),
                AppMonthlyPerformance.year == year,
                AppMonthlyPerformance.month == month,
            )
        )
    ).all()

    total_actual = sum((_amt(r, "revenue_actual", use_oc) for r in cur_rows), Decimal("0"))
    total_plan = sum((_amt(r, "revenue_plan", use_oc) for r in cur_rows), Decimal("0"))
    total_spend = sum((_amt(r, "spend_actual", use_oc) for r in cur_rows), Decimal("0"))

    # P&L aggregates for the current month
    total_apple_fee = Decimal("0")
    total_tax = Decimal("0")
    total_cost_operate = Decimal("0")
    for r in cur_rows:
        ra = _amt(r, "revenue_actual", use_oc)
        co = _amt(r, "cost_operate", use_oc)
        pnl = compute_pnl_fields(ra, _amt(r, "spend_actual", use_oc), r.apple_fee_pct, r.tax_pct, co)
        total_apple_fee += pnl["apple_fee_amount"]
        total_tax += pnl["tax_amount"]
        total_cost_operate += co
    total_gross_profit = total_actual - total_spend
    total_net_profit = total_gross_profit - total_apple_fee - total_tax - total_cost_operate

    kpi_pct = _safe_div(total_actual * 100, total_plan) if total_plan else None
    portfolio_romi = _safe_div(total_actual, total_spend) if total_spend else None

    on_track = sum(
        1 for r in cur_rows
        if _amt(r, "revenue_plan", use_oc) and _amt(r, "revenue_actual", use_oc) / _amt(r, "revenue_plan", use_oc) >= Decimal("0.95")
    )

    # Previous month for MoM
    prev_year, prev_month = (year, month - 1) if month > 1 else (year - 1, 12)
    prev_rows = db.scalars(
        select(AppMonthlyPerformance).where(
            and_(
                AppMonthlyPerformance.app_id.in_(app_ids),
                AppMonthlyPerformance.year == prev_year,
                AppMonthlyPerformance.month == prev_month,
            )
        )
    ).all()
    prev_total = sum((_amt(r, "revenue_actual", use_oc) for r in prev_rows), Decimal("0"))
    mom_pct = _safe_div((total_actual - prev_total) * 100, prev_total) if prev_total else None

    # Top 10 apps by revenue this month
    cur_by_app = {str(r.app_id): r for r in cur_rows}
    top_apps = sorted(
        [
            {
                "app_id": str(app.id),
                "code": app.code,
                "revenue": float(_amt(cur_by_app[str(app.id)], "revenue_actual", use_oc)) if str(app.id) in cur_by_app else 0,
            }
            for app in apps
        ],
        key=lambda x: x["revenue"],
        reverse=True,
    )[:10]

    # BCG: need YTD current year revenue + prior year
    ytd_rows = db.scalars(
        select(AppMonthlyPerformance).where(
            and_(
                AppMonthlyPerformance.app_id.in_(app_ids),
                AppMonthlyPerformance.year == year,
            )
        )
    ).all()
    ytd_by_app: dict[str, Decimal] = {}
    for r in ytd_rows:
        aid = str(r.app_id)
        ytd_by_app[aid] = ytd_by_app.get(aid, Decimal("0")) + _amt(r, "revenue_actual", use_oc)

    prior_rows = db.scalars(
        select(AppMonthlyPerformance).where(
            and_(
                AppMonthlyPerformance.app_id.in_(app_ids),
                AppMonthlyPerformance.year == year - 1,
            )
        )
    ).all()
    prior_by_app: dict[str, Decimal] = {}
    for r in prior_rows:
        aid = str(r.app_id)
        prior_by_app[aid] = prior_by_app.get(aid, Decimal("0")) + _amt(r, "revenue_actual", use_oc)

    portfolio_ytd = sum(ytd_by_app.values()) or Decimal("1")

    bcg_data = []
    for app in apps:
        aid = str(app.id)
        rev = ytd_by_app.get(aid, Decimal("0"))
        share = float(rev / portfolio_ytd * 100)
        prior = prior_by_app.get(aid, Decimal("0"))
        yoy = float((rev - prior) / prior * 100) if prior else None
        bcg_data.append({
            "app_id": aid,
            "code": app.code,
            "name": app.name,
            "revenue_share_pct": round(share, 2),
            "yoy_growth_pct": round(yoy, 2) if yoy is not None else None,
            "revenue_abs": float(rev),
            "bcg_class": classify_bcg(share, yoy),
        })

    # Revenue mix monthly (last 12 months)
    mix_months = _last_12_months(year, month)
    mix_rows = db.scalars(
        select(AppMonthlyPerformance).where(
            and_(
                AppMonthlyPerformance.app_id.in_(app_ids),
                AppMonthlyPerformance.year.in_([ym[0] for ym in mix_months]),
            )
        )
    ).all()

    mix_by_ym: dict[tuple[int, int], dict[str, Decimal]] = {}
    for r in mix_rows:
        ym = (r.year, r.month)
        if ym not in mix_by_ym:
            mix_by_ym[ym] = {
                "iap_pure": Decimal("0"),
                "hybrid": Decimal("0"),
                "old": Decimal("0"),
                "new": Decimal("0"),
                "discontinued": Decimal("0"),
            }
        cat = app_by_id.get(str(r.app_id), None)
        if cat and cat.category in mix_by_ym[ym]:
            mix_by_ym[ym][cat.category] += _amt(r, "revenue_actual", use_oc)

    _zero = {"iap_pure": 0.0, "hybrid": 0.0, "old": 0.0, "new": 0.0, "discontinued": 0.0}
    revenue_mix_monthly = [
        {
            "year": y, "month": m,
            **{k: float(mix_by_ym.get((y, m), {}).get(k, 0)) for k in _zero},
        }
        for y, m in mix_months
    ]

    return {
        "year": year,
        "month": month,
        "total_revenue_actual": float(total_actual),
        "total_revenue_plan": float(total_plan),
        "kpi_pct": float(kpi_pct) if kpi_pct is not None else None,
        "apps_on_track": on_track,
        "apps_total": len(apps),
        "total_spend": float(total_spend),
        "portfolio_romi": float(portfolio_romi) if portfolio_romi is not None else None,
        "mom_growth_pct": float(mom_pct) if mom_pct is not None else None,
        "total_apple_fee": float(total_apple_fee),
        "total_tax": float(total_tax),
        "total_cost_operate": float(total_cost_operate),
        "total_gross_profit": float(total_gross_profit),
        "total_net_profit": float(total_net_profit),
        "top_apps": top_apps,
        "bcg_data": bcg_data,
        "revenue_mix_monthly": revenue_mix_monthly,
    }


def get_app_analytics(db: Session, app_id: UUID, year: int, currency: str = "vnd") -> dict:
    use_oc = currency == "oc"
    app = db.scalar(select(AppPortfolio).where(AppPortfolio.id == str(app_id)))
    if not app:
        return {}

    rows = db.scalars(
        select(AppMonthlyPerformance).where(
            and_(
                AppMonthlyPerformance.app_id == str(app_id),
                AppMonthlyPerformance.year == year,
            )
        ).order_by(AppMonthlyPerformance.month)
    ).all()

    monthly = []
    for r in rows:
        ra = _amt(r, "revenue_actual", use_oc)
        rp = _amt(r, "revenue_plan", use_oc)
        sa = _amt(r, "spend_actual", use_oc)
        sp = _amt(r, "spend_plan", use_oc)
        co = _amt(r, "cost_operate", use_oc)
        fields = compute_perf_fields(ra, rp, sa)
        pnl = compute_pnl_fields(ra, sa, r.apple_fee_pct, r.tax_pct, co)
        monthly.append({
            "id": str(r.id),
            "app_id": str(r.app_id),
            "year": r.year,
            "month": r.month,
            "revenue_actual": float(ra),
            "revenue_plan": float(rp),
            "spend_actual": float(sa),
            "spend_plan": float(sp),
            "kpi_target_days": r.kpi_target_days,
            "kpi_actual_days": r.kpi_actual_days,
            "kpi_achievement_pct": float(r.kpi_achievement_pct) if r.kpi_achievement_pct else None,
            "period_mid_actual": float(r.period_mid_actual) if r.period_mid_actual else None,
            "apple_fee_pct": float(r.apple_fee_pct) if r.apple_fee_pct is not None else None,
            "tax_pct": float(r.tax_pct) if r.tax_pct is not None else None,
            "cost_operate": float(co),
            "cost_operate_oc": float(r.cost_operate_oc) if r.cost_operate_oc is not None else None,
            "notes": r.notes,
            "kpi_pct": fields.get("kpi_pct"),
            "romi": fields.get("romi"),
            "kpi_status": fields.get("kpi_status"),
            "apple_fee_amount": float(pnl["apple_fee_amount"]),
            "tax_amount": float(pnl["tax_amount"]),
            "gross_profit": float(pnl["gross_profit"]),
            "net_profit": float(pnl["net_profit"]),
        })

    # Trend: last 3 months vs prior 3 months
    rev_last3 = sum(m["revenue_actual"] for m in monthly[-3:]) if len(monthly) >= 3 else None
    rev_prev3 = sum(m["revenue_actual"] for m in monthly[-6:-3]) if len(monthly) >= 6 else None
    spend_last3 = sum(m["spend_actual"] for m in monthly[-3:]) if len(monthly) >= 3 else None
    spend_prev3 = sum(m["spend_actual"] for m in monthly[-6:-3]) if len(monthly) >= 6 else None

    def pct_change(a, b):
        if not b:
            return None
        return round((a - b) / b * 100, 1)

    return {
        "app_id": str(app_id),
        "code": app.code,
        "name": app.name,
        "year": year,
        "monthly": monthly,
        "trend_revenue_pct": pct_change(rev_last3, rev_prev3),
        "trend_spend_pct": pct_change(spend_last3, spend_prev3),
        "trend_romi_pct": None,
    }


def get_portfolio_pnl_rollup(
    db: Session,
    tenant_id: UUID,
    anchor_year: int,
    anchor_month: int,
    periods: int = 15,
    currency: str = "vnd",
) -> dict:
    """Sheet4-style P&L roll-up: `periods` months ending at (anchor_year, anchor_month).

    Each row contains IAP/Hybrid/Total breakdown for revenue and marketing cost,
    plus Apple fee, tax, cost_operate, gross profit, and net profit.
    Apps with category outside iap_pure / hybrid contribute to Total only.
    """
    use_oc = currency == "oc"

    ym_list: list[tuple[int, int]] = []
    y, m = anchor_year, anchor_month
    for _ in range(periods):
        ym_list.append((y, m))
        m -= 1
        if m == 0:
            m, y = 12, y - 1
    ym_list = list(reversed(ym_list))

    apps = db.scalars(
        select(AppPortfolio).where(AppPortfolio.tenant_id == str(tenant_id))
    ).all()
    if not apps:
        return {
            "anchor_year": anchor_year,
            "anchor_month": anchor_month,
            "periods": periods,
            "rows": [],
        }
    app_cat = {str(a.id): a.category for a in apps}
    app_ids = list(app_cat.keys())

    years_in_range = sorted({yr for yr, _ in ym_list})
    perf_rows = db.scalars(
        select(AppMonthlyPerformance).where(
            and_(
                AppMonthlyPerformance.app_id.in_(app_ids),
                AppMonthlyPerformance.year.in_(years_in_range),
            )
        )
    ).all()
    by_ym: dict[tuple[int, int], list[AppMonthlyPerformance]] = {ym: [] for ym in ym_list}
    for r in perf_rows:
        key = (r.year, r.month)
        if key in by_ym:
            by_ym[key].append(r)

    rows = []
    for (yr, mo) in ym_list:
        rev_iap = rev_hyb = cost_iap = cost_hyb = Decimal("0")
        rev_tot = cost_tot = apple_fee = tax_amt = cost_op = Decimal("0")
        for r in by_ym[(yr, mo)]:
            cat = app_cat.get(str(r.app_id))
            ra = _amt(r, "revenue_actual", use_oc)
            sa = _amt(r, "spend_actual", use_oc)
            co = _amt(r, "cost_operate", use_oc)
            pnl = compute_pnl_fields(ra, sa, r.apple_fee_pct, r.tax_pct, co)
            rev_tot += ra
            cost_tot += sa
            apple_fee += pnl["apple_fee_amount"]
            tax_amt += pnl["tax_amount"]
            cost_op += co
            if cat == "iap_pure":
                rev_iap += ra
                cost_iap += sa
            elif cat == "hybrid":
                rev_hyb += ra
                cost_hyb += sa
        gp = rev_tot - cost_tot
        np = gp - apple_fee - tax_amt - cost_op
        rows.append({
            "year": yr,
            "month": mo,
            "revenue_iap": float(rev_iap),
            "revenue_hybrid": float(rev_hyb),
            "revenue_total": float(rev_tot),
            "cost_iap": float(cost_iap),
            "cost_hybrid": float(cost_hyb),
            "cost_total": float(cost_tot),
            "apple_fee": float(apple_fee),
            "tax_amount": float(tax_amt),
            "cost_operate": float(cost_op),
            "gross_profit": float(gp),
            "net_profit": float(np),
        })

    return {
        "anchor_year": anchor_year,
        "anchor_month": anchor_month,
        "periods": periods,
        "rows": rows,
    }


# ── Bi-weekly KPI checkpoints ─────────────────────────────────────────────────


def _checkpoint_to_dict(r: AppKpiCheckpoint) -> dict:
    return {
        "id": str(r.id),
        "app_id": str(r.app_id),
        "year": r.year,
        "month": r.month,
        "cutoff_day": r.cutoff_day,
        "actual_value": float(r.actual_value),
        "actual_value_oc": float(r.actual_value_oc) if r.actual_value_oc is not None else None,
        "plan_per_day": float(r.plan_per_day) if r.plan_per_day is not None else None,
        "achievement_pct": float(r.achievement_pct) if r.achievement_pct is not None else None,
        "note": r.note,
    }


def _compute_achievement(
    actual_value: Decimal, plan_per_day: Decimal | None, cutoff_day: int
) -> Decimal | None:
    """% Đạt = actual_value / (plan_per_day × cutoff_day) × 100."""
    if plan_per_day is None or plan_per_day <= 0 or cutoff_day <= 0:
        return None
    target = plan_per_day * Decimal(cutoff_day)
    if target <= 0:
        return None
    return (actual_value * 100 / target).quantize(_Q2)


def list_checkpoints(db: Session, app_id: UUID, year: int | None = None) -> list[dict]:
    q = select(AppKpiCheckpoint).where(AppKpiCheckpoint.app_id == str(app_id))
    if year is not None:
        q = q.where(AppKpiCheckpoint.year == year)
    q = q.order_by(
        AppKpiCheckpoint.year,
        AppKpiCheckpoint.month,
        AppKpiCheckpoint.cutoff_day,
    )
    return [_checkpoint_to_dict(r) for r in db.scalars(q).all()]


def upsert_checkpoint(
    db: Session,
    *,
    app_id: UUID,
    year: int,
    month: int,
    cutoff_day: int,
    actual_value: Decimal,
    actual_value_oc: Decimal | None,
    plan_per_day: Decimal | None,
    note: str | None,
    tenant_id: UUID,
) -> dict | None:
    """Insert or update a checkpoint. Returns None if app doesn't belong to tenant."""
    app = db.scalar(
        select(AppPortfolio).where(
            AppPortfolio.id == str(app_id),
            AppPortfolio.tenant_id == str(tenant_id),
        )
    )
    if not app:
        return None

    ach = _compute_achievement(actual_value, plan_per_day, cutoff_day)

    existing = db.scalar(
        select(AppKpiCheckpoint).where(
            AppKpiCheckpoint.app_id == str(app_id),
            AppKpiCheckpoint.year == year,
            AppKpiCheckpoint.month == month,
            AppKpiCheckpoint.cutoff_day == cutoff_day,
        )
    )
    if existing:
        existing.actual_value = actual_value
        existing.actual_value_oc = actual_value_oc
        existing.plan_per_day = plan_per_day
        existing.achievement_pct = ach
        existing.note = note
        db.flush()
        return _checkpoint_to_dict(existing)

    chkpt = AppKpiCheckpoint(
        app_id=str(app_id),
        year=year,
        month=month,
        cutoff_day=cutoff_day,
        actual_value=actual_value,
        actual_value_oc=actual_value_oc,
        plan_per_day=plan_per_day,
        achievement_pct=ach,
        note=note,
    )
    db.add(chkpt)
    db.flush()
    return _checkpoint_to_dict(chkpt)


def delete_checkpoint(db: Session, checkpoint_id: UUID, tenant_id: UUID) -> bool:
    chkpt = db.scalar(
        select(AppKpiCheckpoint).where(AppKpiCheckpoint.id == str(checkpoint_id))
    )
    if not chkpt:
        return False
    owner = db.scalar(
        select(AppPortfolio).where(
            AppPortfolio.id == chkpt.app_id,
            AppPortfolio.tenant_id == str(tenant_id),
        )
    )
    if not owner:
        return False
    db.delete(chkpt)
    db.flush()
    return True


# ── Scenarios (named plan versions) ───────────────────────────────────────────


def _scenario_to_dict(s: MarketingScenario) -> dict:
    return {
        "id": str(s.id),
        "tenant_id": str(s.tenant_id),
        "name": s.name,
        "type": s.type,
        "version": s.version,
        "period_start": s.period_start,
        "period_end": s.period_end,
        "is_active": s.is_active,
        "is_baseline": s.is_baseline,
        "baseline_for_year": s.baseline_for_year,
        "baseline_locked_at": s.baseline_locked_at,
        "baseline_locked_by_user_id": str(s.baseline_locked_by_user_id) if s.baseline_locked_by_user_id else None,
    }


def _line_to_dict(line: ScenarioLine) -> dict:
    return {
        "id": str(line.id),
        "scenario_id": str(line.scenario_id),
        "app_id": str(line.app_id),
        "year": line.year,
        "month": line.month,
        "revenue_projected": line.revenue_projected,
        "spend_projected": line.spend_projected,
        "growth_factor": line.growth_factor,
    }


def list_scenarios(
    db: Session,
    tenant_id: UUID,
    *,
    is_baseline: bool | None = None,
    year: int | None = None,
) -> list[dict]:
    stmt = (
        select(MarketingScenario)
        .where(MarketingScenario.tenant_id == str(tenant_id))
    )
    if is_baseline is not None:
        stmt = stmt.where(MarketingScenario.is_baseline == is_baseline)
    if year is not None:
        stmt = stmt.where(MarketingScenario.baseline_for_year == year)
    stmt = stmt.order_by(MarketingScenario.is_active.desc(), MarketingScenario.created_at.desc())
    rows = db.scalars(stmt).all()
    return [_scenario_to_dict(s) for s in rows]


def get_scenario(db: Session, scenario_id: UUID, tenant_id: UUID) -> MarketingScenario | None:
    return db.scalar(
        select(MarketingScenario).where(
            MarketingScenario.id == str(scenario_id),
            MarketingScenario.tenant_id == str(tenant_id),
        )
    )


def create_scenario(
    db: Session, *, tenant_id: UUID, name: str, type_: str, period_start, period_end
) -> MarketingScenario:
    sc = MarketingScenario(
        tenant_id=str(tenant_id),
        name=name,
        type=type_,
        version=1,
        period_start=period_start,
        period_end=period_end,
        is_active=False,
    )
    db.add(sc)
    db.flush()
    return sc


def update_scenario(
    db: Session,
    *,
    scenario_id: UUID,
    tenant_id: UUID,
    name: str | None = None,
    type_: str | None = None,
    period_start=None,
    period_end=None,
) -> MarketingScenario | None:
    sc = get_scenario(db, scenario_id, tenant_id)
    if not sc:
        return None
    if name is not None:
        sc.name = name
    if type_ is not None:
        sc.type = type_
    if period_start is not None:
        sc.period_start = period_start
    if period_end is not None:
        sc.period_end = period_end
    db.flush()
    return sc


def delete_scenario(db: Session, scenario_id: UUID, tenant_id: UUID) -> bool:
    sc = get_scenario(db, scenario_id, tenant_id)
    if not sc:
        return False
    db.delete(sc)
    db.flush()
    return True


def list_scenario_lines(db: Session, scenario_id: UUID) -> list[dict]:
    rows = db.scalars(
        select(ScenarioLine)
        .where(ScenarioLine.scenario_id == str(scenario_id))
        .order_by(ScenarioLine.year, ScenarioLine.month, ScenarioLine.app_id)
    ).all()
    return [_line_to_dict(line) for line in rows]


def bulk_upsert_scenario_lines(
    db: Session, scenario_id: UUID, items: list[dict]
) -> int:
    """Insert or update scenario lines. Returns count of touched rows."""
    count = 0
    for item in items:
        existing = db.scalar(
            select(ScenarioLine).where(
                ScenarioLine.scenario_id == str(scenario_id),
                ScenarioLine.app_id == str(item["app_id"]),
                ScenarioLine.year == item["year"],
                ScenarioLine.month == item["month"],
            )
        )
        if existing:
            existing.revenue_projected = item.get("revenue_projected", Decimal("0"))
            existing.spend_projected = item.get("spend_projected", Decimal("0"))
            existing.growth_factor = item.get("growth_factor", Decimal("1.0000"))
        else:
            db.add(ScenarioLine(
                scenario_id=str(scenario_id),
                app_id=str(item["app_id"]),
                year=item["year"],
                month=item["month"],
                revenue_projected=item.get("revenue_projected", Decimal("0")),
                spend_projected=item.get("spend_projected", Decimal("0")),
                growth_factor=item.get("growth_factor", Decimal("1.0000")),
            ))
        count += 1
    db.flush()
    return count


def clone_scenario(
    db: Session,
    *,
    source_id: UUID,
    tenant_id: UUID,
    new_name: str,
    period_start=None,
    period_end=None,
) -> MarketingScenario | None:
    """Snapshot source scenario (metadata + all lines) into a new scenario."""
    src = get_scenario(db, source_id, tenant_id)
    if not src:
        return None
    target = MarketingScenario(
        tenant_id=str(tenant_id),
        name=new_name,
        type=src.type,
        version=src.version + 1,
        period_start=period_start or src.period_start,
        period_end=period_end or src.period_end,
        is_active=False,
    )
    db.add(target)
    db.flush()

    src_lines = db.scalars(
        select(ScenarioLine).where(ScenarioLine.scenario_id == str(source_id))
    ).all()
    for line in src_lines:
        db.add(ScenarioLine(
            scenario_id=str(target.id),
            app_id=line.app_id,
            year=line.year,
            month=line.month,
            revenue_projected=line.revenue_projected,
            spend_projected=line.spend_projected,
            growth_factor=line.growth_factor,
        ))
    db.flush()
    return target


def activate_scenario(
    db: Session, *, scenario_id: UUID, tenant_id: UUID, sync_mode: str
) -> dict | None:
    """Set the scenario as active and (optionally) sync its lines into
    app_monthly_performance.revenue_plan / spend_plan.

    sync_mode:
      - 'none'                       — only flip is_active
      - 'revenue_plan'               — overwrite revenue_plan
      - 'revenue_and_spend_plan'     — overwrite both
    """
    sc = get_scenario(db, scenario_id, tenant_id)
    if not sc:
        return None

    # Deactivate other active scenarios via ORM to keep session state coherent;
    # flush them BEFORE activating sc so the partial unique index
    # `ux_marketing_scenarios_active` (WHERE is_active=true) never sees two
    # active rows in the same tenant within a single statement.
    others = db.scalars(
        select(MarketingScenario).where(
            MarketingScenario.tenant_id == str(tenant_id),
            MarketingScenario.id != str(scenario_id),
            MarketingScenario.is_active.is_(True),
        )
    ).all()
    for o in others:
        o.is_active = False
    db.flush()
    sc.is_active = True
    db.flush()

    applied = 0
    inserted = 0
    if sync_mode != "none":
        lines = db.scalars(
            select(ScenarioLine).where(ScenarioLine.scenario_id == str(scenario_id))
        ).all()
        # Validate apps belong to tenant (RLS would block else anyway)
        tenant_app_ids = {
            str(a.id) for a in db.scalars(
                select(AppPortfolio).where(AppPortfolio.tenant_id == str(tenant_id))
            ).all()
        }
        for line in lines:
            if str(line.app_id) not in tenant_app_ids:
                continue
            existing = db.scalar(
                select(AppMonthlyPerformance).where(
                    AppMonthlyPerformance.app_id == str(line.app_id),
                    AppMonthlyPerformance.year == line.year,
                    AppMonthlyPerformance.month == line.month,
                )
            )
            if existing:
                existing.revenue_plan = line.revenue_projected
                if sync_mode == "revenue_and_spend_plan":
                    existing.spend_plan = line.spend_projected
                applied += 1
            else:
                db.add(AppMonthlyPerformance(
                    app_id=str(line.app_id),
                    year=line.year,
                    month=line.month,
                    revenue_plan=line.revenue_projected,
                    revenue_actual=Decimal("0"),
                    spend_plan=line.spend_projected if sync_mode == "revenue_and_spend_plan" else Decimal("0"),
                    spend_actual=Decimal("0"),
                    cost_operate=Decimal("0"),
                ))
                inserted += 1
        db.flush()

    return {
        "scenario_id": str(scenario_id),
        "sync_mode": sync_mode,
        "applied_count": applied,
        "inserted_count": inserted,
    }


def compare_scenarios(db: Session, scenario_ids: list[UUID], tenant_id: UUID) -> dict:
    """Aggregate compare: per (year, month), summed revenue/spend per scenario."""
    scenarios: list[MarketingScenario] = []
    for sid in scenario_ids:
        sc = get_scenario(db, sid, tenant_id)
        if sc:
            scenarios.append(sc)
    if not scenarios:
        return {"scenarios": [], "rows": []}

    # Aggregate lines per (year, month, scenario_id)
    ids = [str(s.id) for s in scenarios]
    lines = db.scalars(
        select(ScenarioLine).where(ScenarioLine.scenario_id.in_(ids))
    ).all()
    agg: dict[tuple[int, int], dict[str, tuple[Decimal, Decimal]]] = {}
    for line in lines:
        key = (line.year, line.month)
        if key not in agg:
            agg[key] = {sid: (Decimal("0"), Decimal("0")) for sid in ids}
        cur = agg[key][str(line.scenario_id)]
        agg[key][str(line.scenario_id)] = (
            cur[0] + line.revenue_projected,
            cur[1] + line.spend_projected,
        )

    rows = []
    for (y, m) in sorted(agg.keys()):
        rev_total = Decimal("0")
        spend_total = Decimal("0")
        cells = []
        for sc in scenarios:
            rev, spend = agg[(y, m)].get(str(sc.id), (Decimal("0"), Decimal("0")))
            rev_total += rev
            spend_total += spend
            cells.append({
                "scenario_id": str(sc.id),
                "name": sc.name,
                "revenue_projected": float(rev),
                "spend_projected": float(spend),
            })
        rows.append({
            "year": y,
            "month": m,
            "cells": cells,
            "revenue_total": float(rev_total),
            "spend_total": float(spend_total),
        })

    return {
        "scenarios": [_scenario_to_dict(s) for s in scenarios],
        "rows": rows,
    }


def _empty_overview(year: int, month: int) -> dict:
    return {
        "year": year, "month": month,
        "total_revenue_actual": 0, "total_revenue_plan": 0,
        "kpi_pct": None, "apps_on_track": 0, "apps_total": 0,
        "total_spend": 0, "portfolio_romi": None, "mom_growth_pct": None,
        "total_apple_fee": 0, "total_tax": 0, "total_cost_operate": 0,
        "total_gross_profit": 0, "total_net_profit": 0,
        "top_apps": [], "bcg_data": [], "revenue_mix_monthly": [],
    }


def _last_12_months(year: int, month: int) -> list[tuple[int, int]]:
    result = []
    y, m = year, month
    for _ in range(12):
        result.append((y, m))
        m -= 1
        if m == 0:
            m = 12
            y -= 1
    return list(reversed(result))


# ── Baseline (ảnh chụp kế hoạch tại 1 thời điểm) ──────────────────────────────

def snapshot_baseline_from_plan(
    db: Session,
    *,
    tenant_id: UUID,
    year: int,
    name: str,
    actor_user_id: UUID,
) -> MarketingScenario:
    """Tạo 1 MarketingScenario mới với is_baseline=true, copy toàn bộ revenue_plan/spend_plan
    của (tenant, year) từ app_monthly_performance vào scenario_lines.

    Trùng (tenant_id, baseline_for_year) khi đã có baseline cho năm này → AppError.
    Caller phải bỏ flag baseline cũ trước (DELETE /scenarios/{id}/baseline-flag).
    """
    sc = MarketingScenario(
        tenant_id=str(tenant_id),
        name=name,
        type="custom",
        version=1,
        period_start=date(year, 1, 1),
        period_end=date(year, 12, 31),
        is_active=False,
        is_baseline=True,
        baseline_for_year=year,
        baseline_locked_at=datetime.now(timezone.utc),
        baseline_locked_by_user_id=str(actor_user_id),
    )
    db.add(sc)
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        # Phân biệt unique constraint vi phạm: uq_marketing_scenarios_baseline_per_year
        # vs uq_marketing_scenarios_tenant_name. Cả 2 đều rơi vào IntegrityError.
        msg = str(exc.orig).lower() if exc.orig else str(exc).lower()
        if "baseline_per_year" in msg:
            raise AppError(
                f"Baseline cho năm {year} đã tồn tại. Hãy bỏ flag baseline cũ trước.",
                status_code=409, code="baseline_conflict",
            ) from None
        if "tenant_name" in msg:
            raise AppError(
                "Tên baseline trùng với 1 scenario đã có. Đổi tên khác.",
                status_code=409, code="name_conflict",
            ) from None
        raise

    # Đọc tất cả (app, year, month) trong year và copy plan vào scenario_lines.
    perf_rows = db.scalars(
        select(AppMonthlyPerformance)
        .join(AppPortfolio, AppPortfolio.id == AppMonthlyPerformance.app_id)
        .where(
            AppPortfolio.tenant_id == str(tenant_id),
            AppMonthlyPerformance.year == year,
        )
    ).all()
    for r in perf_rows:
        db.add(ScenarioLine(
            scenario_id=str(sc.id),
            app_id=str(r.app_id),
            year=r.year,
            month=r.month,
            revenue_projected=r.revenue_plan,
            spend_projected=r.spend_plan,
            growth_factor=Decimal("1.0000"),
        ))
    db.flush()
    return sc


def clear_baseline_flag(
    db: Session, *, scenario_id: UUID, tenant_id: UUID
) -> MarketingScenario | None:
    """Bỏ flag is_baseline (giữ scenario + lines, nhưng không còn là baseline)."""
    sc = get_scenario(db, scenario_id, tenant_id)
    if not sc:
        return None
    sc.is_baseline = False
    sc.baseline_for_year = None
    sc.baseline_locked_at = None
    sc.baseline_locked_by_user_id = None
    db.flush()
    return sc


def get_baseline_plan_rows(
    db: Session,
    *,
    tenant_id: UUID,
    scenario_id: UUID,
    app_id: UUID | None = None,
    year: int | None = None,
) -> list[dict]:
    """Trả về các dòng revenue_plan/spend_plan từ scenario_lines của baseline.
    Dùng bởi PerformanceEntryTab để hiển thị giá trị baseline diff với plan hiện tại.

    Nếu scenario_id không thuộc tenant → trả [] (RLS-friendly, no leak).
    """
    sc = get_scenario(db, scenario_id, tenant_id)
    if not sc or not sc.is_baseline:
        return []
    stmt = (
        select(ScenarioLine, AppPortfolio)
        .join(AppPortfolio, AppPortfolio.id == ScenarioLine.app_id)
        .where(
            ScenarioLine.scenario_id == str(scenario_id),
            AppPortfolio.tenant_id == str(tenant_id),
        )
    )
    if app_id is not None:
        stmt = stmt.where(ScenarioLine.app_id == str(app_id))
    if year is not None:
        stmt = stmt.where(ScenarioLine.year == year)
    rows = db.execute(stmt).all()
    return [
        {
            "app_id": str(line.app_id),
            "year": line.year,
            "month": line.month,
            "revenue_plan": line.revenue_projected,
            "spend_plan": line.spend_projected,
        }
        for line, _app in rows
    ]
