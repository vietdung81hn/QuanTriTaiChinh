from __future__ import annotations

from decimal import Decimal
from typing import Any

from sqlalchemy import ForeignKey, Numeric, SmallInteger, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UuidPkMixin


class FinancialPlan(UuidPkMixin, TimestampMixin, Base):
    __tablename__ = "financial_plans"

    tenant_id: Mapped[str] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    year: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    tax_rate: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False, default=Decimal("20.00"))


class FinancialPlanRow(UuidPkMixin, TimestampMixin, Base):
    __tablename__ = "financial_plan_rows"

    plan_id: Mapped[str] = mapped_column(UUID(as_uuid=True), ForeignKey("financial_plans.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    row_type: Mapped[str] = mapped_column(String(10), nullable=False)  # header | data | formula
    sort_order: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    account_config: Mapped[list[dict] | None] = mapped_column(JSONB, nullable=True)
    formula: Mapped[str | None] = mapped_column(Text, nullable=True)
    row_format: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    flow_type: Mapped[str | None] = mapped_column(String(10), nullable=True)  # 'thu' | 'chi'
    cost_type: Mapped[str | None] = mapped_column(String(10), nullable=True)  # 'fixed' | 'variable'
    m01: Mapped[Decimal | None] = mapped_column(Numeric(20, 2), nullable=True)
    m02: Mapped[Decimal | None] = mapped_column(Numeric(20, 2), nullable=True)
    m03: Mapped[Decimal | None] = mapped_column(Numeric(20, 2), nullable=True)
    m04: Mapped[Decimal | None] = mapped_column(Numeric(20, 2), nullable=True)
    m05: Mapped[Decimal | None] = mapped_column(Numeric(20, 2), nullable=True)
    m06: Mapped[Decimal | None] = mapped_column(Numeric(20, 2), nullable=True)
    m07: Mapped[Decimal | None] = mapped_column(Numeric(20, 2), nullable=True)
    m08: Mapped[Decimal | None] = mapped_column(Numeric(20, 2), nullable=True)
    m09: Mapped[Decimal | None] = mapped_column(Numeric(20, 2), nullable=True)
    m10: Mapped[Decimal | None] = mapped_column(Numeric(20, 2), nullable=True)
    m11: Mapped[Decimal | None] = mapped_column(Numeric(20, 2), nullable=True)
    m12: Mapped[Decimal | None] = mapped_column(Numeric(20, 2), nullable=True)
    plan_formulas: Mapped[dict | None] = mapped_column(JSONB, nullable=True)

    def plan_by_month(self) -> dict[int, Decimal]:
        return {
            m: v for m, col in enumerate(
                [self.m01, self.m02, self.m03, self.m04, self.m05, self.m06,
                 self.m07, self.m08, self.m09, self.m10, self.m11, self.m12], start=1
            )
            if (v := col) is not None
        }


class FinancialScenario(UuidPkMixin, Base):
    __tablename__ = "financial_scenarios"

    plan_id: Mapped[str] = mapped_column(UUID(as_uuid=True), ForeignKey("financial_plans.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(Text, nullable=False, default="Kịch bản")
    base_type: Mapped[str] = mapped_column(String(10), nullable=False, default="plan")
    adj_revenue: Mapped[Decimal | None] = mapped_column(Numeric(8, 2), nullable=True)
    adj_cogs: Mapped[Decimal | None] = mapped_column(Numeric(8, 2), nullable=True)
    adj_opex: Mapped[Decimal | None] = mapped_column(Numeric(8, 2), nullable=True)
    adj_fin_income: Mapped[Decimal | None] = mapped_column(Numeric(8, 2), nullable=True)
    adj_fin_expense: Mapped[Decimal | None] = mapped_column(Numeric(8, 2), nullable=True)
