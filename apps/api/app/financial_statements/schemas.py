from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from enum import StrEnum
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class FinancialStatementCode(StrEnum):
    B01A_DNN = "B01a-DNN"
    B02_DNN = "B02-DNN"
    B03_DNN = "B03-DNN"
    F01_DNN = "F01-DNN"


class FinancialStatementCatalogItem(BaseModel):
    code: FinancialStatementCode
    title: str
    available: bool = True
    source_report_type: str | None = None
    source_name: str | None = None
    saved_report_count: int = 0


class FinancialStatementCatalog(BaseModel):
    items: list[FinancialStatementCatalogItem]


class FinancialStatementColumn(BaseModel):
    key: str
    label: str
    type: Literal["text", "amount", "number", "percent"] = "text"
    width: int = Field(default=160, ge=40, le=640)
    align: Literal["left", "center", "right"] = "left"
    group: str | None = None


class FinancialStatementRow(BaseModel):
    key: str
    kind: Literal["section", "detail", "subtotal", "total"] = "detail"
    level: int = Field(default=0, ge=0, le=12)
    label: str
    code: str | None = None
    note: str | None = None
    account_number: str | None = None
    values: dict[str, Decimal | str | int | None] = Field(default_factory=dict)
    source: dict[str, str | int | bool | None] = Field(default_factory=dict)


class FinancialStatementSource(BaseModel):
    procedure: str
    generated_at: datetime
    report_type: str | None = None


class FinancialStatementReport(BaseModel):
    report_code: FinancialStatementCode
    title: str
    subtitle: str
    method_note: str | None = None
    columns: list[FinancialStatementColumn]
    rows: list[FinancialStatementRow]
    source: FinancialStatementSource


class HiddenRowsOut(BaseModel):
    row_keys: list[str]


class HiddenRowsIn(BaseModel):
    row_keys: list[str]


class RatioDef(BaseModel):
    id: str
    group: str
    label: str
    unit: str
    benchmark: str
    manual: bool


class RatioCatalog(BaseModel):
    items: list[RatioDef]


class RatioPeriodOut(BaseModel):
    period_key: str
    values: dict[str, Decimal | None]
    manual: dict[str, Decimal]


class RatioInputsIn(BaseModel):
    year: int = Field(..., ge=1900, le=9999)
    period_key: str
    values: dict[str, Decimal]


class RatioInputsOut(BaseModel):
    year: int
    period_key: str
    values: dict[str, Decimal]


class CondensedBsLine(BaseModel):
    id: str
    label: str
    code: str | None = None
    level: int = Field(default=0, ge=0, le=12)
    kind: Literal["section", "detail", "subtotal", "total"] = "detail"
    section: Literal["asset", "source"]


class CondensedBsCatalog(BaseModel):
    items: list[CondensedBsLine]


class CondensedBsValue(BaseModel):
    amount: Decimal | None = None
    pct: Decimal | None = None


class CondensedBsPeriodOut(BaseModel):
    period_key: str
    values: dict[str, CondensedBsValue]


class FinancialStatementFilters(BaseModel):
    tenant_id: UUID | None = None
    year: int = Field(..., ge=1900, le=9999)
    from_date: date | None = None
    to_date: date | None = None
    branch_id: UUID | None = None
    include_dependent_branch: bool = False
    is_similar_branch: bool = False
    is_working_with_management_book: bool = False
    is_balance_both_side: bool = True

    @property
    def effective_from_date(self) -> date:
        return self.from_date or date(self.year, 1, 1)

    @property
    def effective_to_date(self) -> date:
        return self.to_date or date(self.year, 12, 31)

    @property
    def previous_from_date(self) -> date:
        current = self.effective_from_date
        return date(current.year - 1, current.month, current.day)

    @property
    def previous_to_date(self) -> date:
        current = self.effective_to_date
        return date(current.year - 1, current.month, current.day)

