from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import DateTime, ForeignKey, Integer, Numeric, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, UuidPkMixin


class FinancialStatementHiddenRow(UuidPkMixin, Base):
    """Tenant-wide hidden rows for financial statement reports.

    A row is hidden for every user in the tenant. Managed only by tenant admins
    via the `financial_statements.manage_hidden_rows` permission.
    """

    __tablename__ = "financial_statement_hidden_rows"

    tenant_id: Mapped[str] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    report_code: Mapped[str] = mapped_column(String(10), nullable=False)
    row_key: Mapped[str] = mapped_column(String(200), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )


class FinancialStatementRatioInput(UuidPkMixin, Base):
    """Tenant-wide manual inputs for the financial ratios report (e.g. market price).

    Keyed by (tenant, year, period, metric). Edited by users holding
    `financial_statements.edit_ratio_inputs`.
    """

    __tablename__ = "financial_statement_ratio_inputs"

    tenant_id: Mapped[str] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    period_key: Mapped[str] = mapped_column(String(10), nullable=False)
    metric_key: Mapped[str] = mapped_column(String(30), nullable=False)
    value: Mapped[Decimal] = mapped_column(Numeric(20, 4), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
