from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, field_validator


# ── App Portfolio ──────────────────────────────────────────────────────────────

class AppPortfolioCreate(BaseModel):
    code: str
    name: str
    category: str
    monetization_model: str = "iap"
    status: str = "active"
    launch_date: Optional[date] = None
    notes: Optional[str] = None
    inventory_item_code: Optional[str] = None

    @field_validator("category")
    @classmethod
    def validate_category(cls, v: str) -> str:
        valid = {"iap_pure", "hybrid", "old", "new", "discontinued"}
        if v not in valid:
            raise ValueError(f"category must be one of {valid}")
        return v

    @field_validator("monetization_model")
    @classmethod
    def validate_model(cls, v: str) -> str:
        valid = {"iap", "ads", "hybrid"}
        if v not in valid:
            raise ValueError(f"monetization_model must be one of {valid}")
        return v


class AppPortfolioUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    monetization_model: Optional[str] = None
    status: Optional[str] = None
    launch_date: Optional[date] = None
    notes: Optional[str] = None
    inventory_item_code: Optional[str] = None


class AppPortfolioOut(BaseModel):
    id: UUID
    tenant_id: UUID
    code: str
    name: str
    category: str
    monetization_model: str
    status: str
    launch_date: Optional[date]
    notes: Optional[str]
    inventory_item_code: Optional[str] = None

    model_config = {"from_attributes": True}


# ── Monthly Performance ────────────────────────────────────────────────────────

class PerformanceUpsert(BaseModel):
    app_id: UUID
    year: int
    month: int
    revenue_actual: Decimal = Decimal("0")
    revenue_plan: Decimal = Decimal("0")
    spend_actual: Decimal = Decimal("0")
    spend_plan: Decimal = Decimal("0")
    revenue_actual_oc: Optional[Decimal] = None
    revenue_plan_oc: Optional[Decimal] = None
    spend_actual_oc: Optional[Decimal] = None
    spend_plan_oc: Optional[Decimal] = None
    kpi_target_days: Optional[int] = None
    kpi_actual_days: Optional[int] = None
    kpi_achievement_pct: Optional[Decimal] = None
    period_mid_actual: Optional[Decimal] = None
    # P&L inputs (Sheet4 model)
    apple_fee_pct: Optional[Decimal] = None
    tax_pct: Optional[Decimal] = None
    cost_operate: Decimal = Decimal("0")
    cost_operate_oc: Optional[Decimal] = None
    notes: Optional[str] = None


class PerformanceOut(BaseModel):
    id: UUID
    app_id: UUID
    year: int
    month: int
    revenue_actual: Decimal
    revenue_plan: Decimal
    spend_actual: Decimal
    spend_plan: Decimal
    revenue_actual_oc: Optional[Decimal] = None
    revenue_plan_oc: Optional[Decimal] = None
    spend_actual_oc: Optional[Decimal] = None
    spend_plan_oc: Optional[Decimal] = None
    kpi_target_days: Optional[int]
    kpi_actual_days: Optional[int]
    kpi_achievement_pct: Optional[Decimal]
    period_mid_actual: Optional[Decimal]
    apple_fee_pct: Optional[Decimal] = None
    tax_pct: Optional[Decimal] = None
    cost_operate: Decimal = Decimal("0")
    cost_operate_oc: Optional[Decimal] = None
    notes: Optional[str]
    # computed
    kpi_pct: Optional[Decimal] = None
    romi: Optional[Decimal] = None
    kpi_status: Optional[str] = None  # 'on_track' | 'warning' | 'behind' | 'exceeded'
    # computed P&L
    apple_fee_amount: Optional[Decimal] = None
    tax_amount: Optional[Decimal] = None
    gross_profit: Optional[Decimal] = None
    net_profit: Optional[Decimal] = None

    model_config = {"from_attributes": True}


# ── Campaigns ─────────────────────────────────────────────────────────────────

class CampaignCreate(BaseModel):
    app_id: UUID
    name: str
    start_date: date
    end_date: Optional[date] = None
    budget_plan: Decimal = Decimal("0")
    spend_actual: Decimal = Decimal("0")
    revenue_target: Decimal = Decimal("0")
    budget_plan_oc: Optional[Decimal] = None
    spend_actual_oc: Optional[Decimal] = None
    revenue_target_oc: Optional[Decimal] = None
    objective: Optional[str] = None
    status: str = "planned"
    notes: Optional[str] = None


class CampaignUpdate(BaseModel):
    name: Optional[str] = None
    end_date: Optional[date] = None
    budget_plan: Optional[Decimal] = None
    spend_actual: Optional[Decimal] = None
    revenue_target: Optional[Decimal] = None
    budget_plan_oc: Optional[Decimal] = None
    spend_actual_oc: Optional[Decimal] = None
    revenue_target_oc: Optional[Decimal] = None
    objective: Optional[str] = None
    status: Optional[str] = None
    notes: Optional[str] = None


class CampaignOut(BaseModel):
    id: UUID
    tenant_id: UUID
    app_id: UUID
    app_code: Optional[str] = None
    name: str
    start_date: date
    end_date: Optional[date]
    budget_plan: Decimal
    spend_actual: Decimal
    revenue_target: Decimal
    budget_plan_oc: Optional[Decimal] = None
    spend_actual_oc: Optional[Decimal] = None
    revenue_target_oc: Optional[Decimal] = None
    objective: Optional[str]
    status: str
    notes: Optional[str]
    # computed (based on requested currency)
    budget_utilization_pct: Optional[Decimal] = None
    romi: Optional[Decimal] = None

    model_config = {"from_attributes": True}


# ── Analytics ─────────────────────────────────────────────────────────────────

class BcgPoint(BaseModel):
    app_id: UUID
    code: str
    name: str
    revenue_share_pct: Decimal
    yoy_growth_pct: Optional[Decimal]
    revenue_abs: Decimal
    bcg_class: str  # 'star' | 'cash_cow' | 'question_mark' | 'dog'


class PortfolioOverviewOut(BaseModel):
    year: int
    month: int
    total_revenue_actual: Decimal
    total_revenue_plan: Decimal
    kpi_pct: Optional[Decimal]
    apps_on_track: int
    apps_total: int
    total_spend: Decimal
    portfolio_romi: Optional[Decimal]
    mom_growth_pct: Optional[Decimal]
    # P&L aggregates (current month only)
    total_apple_fee: Decimal = Decimal("0")
    total_tax: Decimal = Decimal("0")
    total_cost_operate: Decimal = Decimal("0")
    total_gross_profit: Decimal = Decimal("0")
    total_net_profit: Decimal = Decimal("0")
    top_apps: list[dict]
    bcg_data: list[BcgPoint]
    revenue_mix_monthly: list[dict]  # [{year, month, iap_pure, hybrid, old, new}]


# ── Scenarios (named plan versions) ───────────────────────────────────────────

_SCENARIO_TYPES = {"safe", "light_growth", "aggressive", "custom"}
_ACTIVATE_MODES = {"none", "revenue_plan", "revenue_and_spend_plan"}


class ScenarioCreate(BaseModel):
    name: str
    type: str = "custom"
    period_start: date
    period_end: date

    @field_validator("type")
    @classmethod
    def _vt(cls, v: str) -> str:
        if v not in _SCENARIO_TYPES:
            raise ValueError(f"type must be one of {_SCENARIO_TYPES}")
        return v


class ScenarioUpdate(BaseModel):
    name: Optional[str] = None
    type: Optional[str] = None
    period_start: Optional[date] = None
    period_end: Optional[date] = None


class ScenarioOut(BaseModel):
    id: UUID
    tenant_id: UUID
    name: str
    type: str
    version: int
    period_start: date
    period_end: date
    is_active: bool
    is_baseline: bool = False
    baseline_for_year: Optional[int] = None
    baseline_locked_at: Optional[datetime] = None
    baseline_locked_by_user_id: Optional[UUID] = None

    model_config = {"from_attributes": True}


class BaselineCreate(BaseModel):
    """Snapshot toàn bộ revenue_plan/spend_plan của (tenant, year) vào 1 scenario mới."""
    year: int
    name: str

    @field_validator("year")
    @classmethod
    def _vy(cls, v: int) -> int:
        if v < 2000 or v > 2100:
            raise ValueError("year must be within 2000..2100")
        return v

    @field_validator("name")
    @classmethod
    def _vn(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("name must not be empty")
        return v


class BaselinePlanRow(BaseModel):
    """1 dòng giá trị baseline cho 1 (app, month) — dùng cho diff trong các tab phân tích."""
    app_id: UUID
    year: int
    month: int
    revenue_plan: Decimal
    spend_plan: Decimal


class BaselinePlanOut(BaseModel):
    """Response cho GET baseline/plan-rows — dùng bởi PerformanceEntryTab để diff."""
    scenario: ScenarioOut
    rows: list[BaselinePlanRow]


class ScenarioLineUpsert(BaseModel):
    app_id: UUID
    year: int
    month: int
    revenue_projected: Decimal = Decimal("0")
    spend_projected: Decimal = Decimal("0")
    growth_factor: Decimal = Decimal("1.0000")


class ScenarioLineOut(BaseModel):
    id: UUID
    scenario_id: UUID
    app_id: UUID
    year: int
    month: int
    revenue_projected: Decimal
    spend_projected: Decimal
    growth_factor: Decimal

    model_config = {"from_attributes": True}


class ScenarioCloneRequest(BaseModel):
    new_name: str
    period_start: Optional[date] = None
    period_end: Optional[date] = None


class ScenarioActivateRequest(BaseModel):
    sync_mode: str = "revenue_plan"

    @field_validator("sync_mode")
    @classmethod
    def _vs(cls, v: str) -> str:
        if v not in _ACTIVATE_MODES:
            raise ValueError(f"sync_mode must be one of {_ACTIVATE_MODES}")
        return v


class ScenarioActivateResult(BaseModel):
    scenario_id: UUID
    sync_mode: str
    applied_count: int   # how many (app, year, month) rows ghi đè
    inserted_count: int  # how many new app_monthly_performance rows tạo


class ScenarioComparisonCell(BaseModel):
    scenario_id: UUID
    name: str
    revenue_projected: Decimal
    spend_projected: Decimal


class ScenarioComparisonRow(BaseModel):
    year: int
    month: int
    cells: list[ScenarioComparisonCell]
    revenue_total: Decimal  # sum across selected scenarios for quick eyeball
    spend_total: Decimal


class ScenarioComparisonOut(BaseModel):
    scenarios: list[ScenarioOut]
    rows: list[ScenarioComparisonRow]


# ── KPI Checkpoints (bi-weekly) ───────────────────────────────────────────────

class KpiCheckpointUpsert(BaseModel):
    app_id: UUID
    year: int
    month: int
    cutoff_day: int
    actual_value: Decimal = Decimal("0")
    actual_value_oc: Optional[Decimal] = None
    plan_per_day: Optional[Decimal] = None
    note: Optional[str] = None


class KpiCheckpointOut(BaseModel):
    id: UUID
    app_id: UUID
    year: int
    month: int
    cutoff_day: int
    actual_value: Decimal
    actual_value_oc: Optional[Decimal] = None
    plan_per_day: Optional[Decimal] = None
    achievement_pct: Optional[Decimal] = None  # auto-computed
    note: Optional[str] = None

    model_config = {"from_attributes": True}


class PortfolioPnlRow(BaseModel):
    year: int
    month: int
    revenue_iap: Decimal
    revenue_hybrid: Decimal
    revenue_total: Decimal
    cost_iap: Decimal
    cost_hybrid: Decimal
    cost_total: Decimal
    apple_fee: Decimal
    tax_amount: Decimal
    cost_operate: Decimal
    gross_profit: Decimal
    net_profit: Decimal


class PortfolioPnlRollupOut(BaseModel):
    anchor_year: int
    anchor_month: int
    periods: int
    rows: list[PortfolioPnlRow]


class AppAnalyticsOut(BaseModel):
    app_id: UUID
    code: str
    name: str
    year: int
    monthly: list[PerformanceOut]
    trend_revenue_pct: Optional[Decimal]  # last 3m vs prev 3m
    trend_spend_pct: Optional[Decimal]
    trend_romi_pct: Optional[Decimal]


# ── Forecast ──────────────────────────────────────────────────────────────────

class ForecastPoint(BaseModel):
    year: int
    month: int
    value: Decimal
    lower_80: Optional[Decimal] = None
    upper_80: Optional[Decimal] = None


class ForecastOut(BaseModel):
    app_id: Optional[UUID]
    scenario: str
    history: list[ForecastPoint]
    forecast: list[ForecastPoint]
    scenarios: dict[str, list[ForecastPoint]]  # all 4 scenarios for comparison


# ── Import ─────────────────────────────────────────────────────────────────────

class ImportPreviewOut(BaseModel):
    valid: list[PerformanceUpsert]
    errors: list[str]
    total_rows: int
