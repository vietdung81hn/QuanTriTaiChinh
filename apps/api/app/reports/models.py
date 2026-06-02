from decimal import Decimal
from typing import Any

from sqlalchemy import Boolean, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UuidPkMixin


class Dataset(UuidPkMixin, TimestampMixin, Base):
    __tablename__ = "datasets"

    tenant_id: Mapped[str | None] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id"))
    key: Mapped[str] = mapped_column(String(160), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    handler_key: Mapped[str] = mapped_column(String(160), nullable=False)
    scope: Mapped[str] = mapped_column(String(20), nullable=False)
    definition: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    version: Mapped[int] = mapped_column(Integer, default=1)


class ReportTemplate(UuidPkMixin, TimestampMixin, Base):
    __tablename__ = "report_templates"

    tenant_id: Mapped[str | None] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id"))
    key: Mapped[str] = mapped_column(String(160), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    scope: Mapped[str] = mapped_column(String(20), nullable=False)
    required_permission: Mapped[str] = mapped_column(String(160), nullable=False)
    definition: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    version: Mapped[int] = mapped_column(Integer, default=1)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class ReportPermission(UuidPkMixin, Base):
    __tablename__ = "report_permissions"

    tenant_id: Mapped[str] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False)
    report_template_id: Mapped[str] = mapped_column(UUID(as_uuid=True), ForeignKey("report_templates.id"))
    permission_key: Mapped[str] = mapped_column(String(160), nullable=False)
    role_id: Mapped[str | None] = mapped_column(UUID(as_uuid=True), ForeignKey("roles.id"))
    user_id: Mapped[str | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))


class ReportGridCell(UuidPkMixin, TimestampMixin, Base):
    """Manual value / Excel formula for a plan_table cell (per row × period).

    Modeled on ``forecast_plan_amounts``: ``value`` holds the manually entered
    number or the cached formula result; ``formula`` holds the Excel string when
    the cell is a formula. Bound rows are never stored here (recomputed live).
    """

    __tablename__ = "report_grid_cells"

    tenant_id: Mapped[str] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    report_key: Mapped[str] = mapped_column(String(160), nullable=False)
    row_key: Mapped[str] = mapped_column(String(200), nullable=False)
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    month: Mapped[int] = mapped_column(Integer, nullable=False)
    value: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0"))
    formula: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by: Mapped[str] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    updated_by: Mapped[str | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)


class ReportSupplementalData(UuidPkMixin, TimestampMixin, Base):
    __tablename__ = "report_supplemental_data"

    tenant_id: Mapped[str] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False)
    report_key: Mapped[str] = mapped_column(String(160), nullable=False)
    scope: Mapped[str] = mapped_column(String(20), nullable=False)
    period: Mapped[str] = mapped_column(String(20), nullable=False, default="")
    row_key: Mapped[str] = mapped_column(String(500), nullable=False, default="")
    data: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    created_by: Mapped[str] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    updated_by: Mapped[str | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))

