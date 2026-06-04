from __future__ import annotations

from decimal import Decimal

from sqlalchemy import Boolean, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.dialects.postgresql import ARRAY, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UuidPkMixin


class ForecastPlanRow(UuidPkMixin, TimestampMixin, Base):
    __tablename__ = "forecast_plan_rows"

    tenant_id: Mapped[str] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False)
    row_type: Mapped[str] = mapped_column(String(10), nullable=False)
    list_item_id: Mapped[str | None] = mapped_column(String(50), nullable=True)
    list_item_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    label: Mapped[str | None] = mapped_column(String(200), nullable=True)
    use_range: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    excluded_row_ids: Mapped[list] = mapped_column(ARRAY(UUID(as_uuid=True)), nullable=False, default=list)
    flow_type: Mapped[str | None] = mapped_column(String(10), nullable=True)
    formula: Mapped[str | None] = mapped_column(Text, nullable=True)


class ForecastPlanAmount(UuidPkMixin, Base):
    __tablename__ = "forecast_plan_amounts"

    row_id: Mapped[str] = mapped_column(UUID(as_uuid=True), ForeignKey("forecast_plan_rows.id", ondelete="CASCADE"), nullable=False)
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    month: Mapped[int] = mapped_column(Integer, nullable=False)
    planned_amount: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0"))
    # Excel-style formula (e.g. "=A1-A2"); when set, planned_amount is the cached value.
    formula: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Manual TT (actual) value for custom rows (data rows pull TT from SQL Server instead).
    actual_amount: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    # Excel-style formula for the TT cell; when set, actual_amount is the cached value.
    actual_formula: Mapped[str | None] = mapped_column(Text, nullable=True)
