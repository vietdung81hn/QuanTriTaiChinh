from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Numeric, SmallInteger, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UuidPkMixin


class AppPortfolio(UuidPkMixin, TimestampMixin, Base):
    __tablename__ = "app_portfolio"

    tenant_id: Mapped[str] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    code: Mapped[str] = mapped_column(String(20), nullable=False)
    name: Mapped[str] = mapped_column(Text, nullable=False, default="")
    # 'iap_pure' | 'hybrid' | 'old' | 'new' | 'discontinued'
    category: Mapped[str] = mapped_column(Text, nullable=False)
    # 'iap' | 'ads' | 'hybrid'
    monetization_model: Mapped[str] = mapped_column(Text, nullable=False, default="iap")
    # 'active' | 'discontinued' | 'paused'
    status: Mapped[str] = mapped_column(Text, nullable=False, default="active")
    launch_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    inventory_item_code: Mapped[str | None] = mapped_column(String(25), nullable=True)


class AppMonthlyPerformance(UuidPkMixin, TimestampMixin, Base):
    __tablename__ = "app_monthly_performance"

    app_id: Mapped[str] = mapped_column(UUID(as_uuid=True), ForeignKey("app_portfolio.id", ondelete="CASCADE"), nullable=False)
    year: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    month: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    revenue_actual: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0"))
    revenue_plan: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0"))
    spend_actual: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0"))
    spend_plan: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0"))
    revenue_actual_oc: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    revenue_plan_oc: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    spend_actual_oc: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    spend_plan_oc: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    kpi_target_days: Mapped[int | None] = mapped_column(SmallInteger, nullable=True)
    kpi_actual_days: Mapped[int | None] = mapped_column(SmallInteger, nullable=True)
    kpi_achievement_pct: Mapped[Decimal | None] = mapped_column(Numeric(6, 2), nullable=True)
    period_mid_actual: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    # P&L decomposition (Sheet4-style). NULL pct = not applicable (e.g. Android-only).
    apple_fee_pct: Mapped[Decimal | None] = mapped_column(Numeric(5, 4), nullable=True)
    tax_pct: Mapped[Decimal | None] = mapped_column(Numeric(5, 4), nullable=True)
    cost_operate: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0"))
    cost_operate_oc: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)


class AppKpiCheckpoint(UuidPkMixin, TimestampMixin, Base):
    __tablename__ = "app_kpi_checkpoints"

    app_id: Mapped[str] = mapped_column(UUID(as_uuid=True), ForeignKey("app_portfolio.id", ondelete="CASCADE"), nullable=False)
    year: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    month: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    cutoff_day: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    actual_value: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0"))
    actual_value_oc: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    plan_per_day: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    achievement_pct: Mapped[Decimal | None] = mapped_column(Numeric(6, 2), nullable=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)


class MarketingScenario(UuidPkMixin, Base):
    __tablename__ = "marketing_scenarios"

    tenant_id: Mapped[str] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    # 'safe' | 'light_growth' | 'aggressive' | 'custom'
    type: Mapped[str] = mapped_column(Text, nullable=False, default="custom")
    version: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=1)
    period_start: Mapped[date] = mapped_column(Date, nullable=False)
    period_end: Mapped[date] = mapped_column(Date, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    # Baseline = ảnh chụp kế hoạch ở 1 thời điểm; 1 baseline / (tenant, year) — enforced by partial unique index.
    is_baseline: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    baseline_for_year: Mapped[int | None] = mapped_column(SmallInteger, nullable=True)
    baseline_locked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    baseline_locked_by_user_id: Mapped[str | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )


class ScenarioLine(UuidPkMixin, Base):
    __tablename__ = "scenario_lines"

    scenario_id: Mapped[str] = mapped_column(UUID(as_uuid=True), ForeignKey("marketing_scenarios.id", ondelete="CASCADE"), nullable=False)
    app_id: Mapped[str] = mapped_column(UUID(as_uuid=True), ForeignKey("app_portfolio.id", ondelete="CASCADE"), nullable=False)
    year: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    month: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    revenue_projected: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0"))
    spend_projected: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0"))
    growth_factor: Mapped[Decimal] = mapped_column(Numeric(6, 4), nullable=False, default=Decimal("1.0000"))


class MarketingCampaign(UuidPkMixin, TimestampMixin, Base):
    __tablename__ = "marketing_campaigns"

    tenant_id: Mapped[str] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    app_id: Mapped[str] = mapped_column(UUID(as_uuid=True), ForeignKey("app_portfolio.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    budget_plan: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0"))
    spend_actual: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0"))
    revenue_target: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0"))
    budget_plan_oc: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    spend_actual_oc: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    revenue_target_oc: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    # 'launch' | 'growth' | 'retention' | 'recovery' | 'test'
    objective: Mapped[str | None] = mapped_column(Text, nullable=True)
    # 'planned' | 'active' | 'completed' | 'paused' | 'cancelled'
    status: Mapped[str] = mapped_column(Text, nullable=False, default="planned")
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
