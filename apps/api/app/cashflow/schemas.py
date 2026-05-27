from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class CashflowFilter(BaseModel):
    q: str | None = None
    type: Literal["all", "inflow", "outflow"] = "all"
    category_id: int | None = None
    fund_id: str | None = None
    year: int | None = None
    month: int | None = None
    date_from: date | None = None
    date_to: date | None = None
    group: str | None = None
    created_by: str | None = None
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=50, ge=1, le=500)


class CashflowTransaction(BaseModel):
    ref_date: datetime
    created_by: str | None
    flow_type: Literal["inflow", "outflow"]
    source: Literal["cash", "bank"]
    group_name: str | None
    category_name: str | None
    fund_name: str | None
    customer_name: str | None
    supplier_name: str | None
    contract_code: str | None
    invoice_no: str | None
    amount: Decimal
    description: str | None
    note: str | None


class CashflowTransactionPage(BaseModel):
    items: list[CashflowTransaction]
    total: int
    page: int
    page_size: int


class CashflowSummary(BaseModel):
    total_inflow: Decimal
    total_outflow: Decimal
    net_cashflow: Decimal


class CashflowByDayPoint(BaseModel):
    date: date
    inflow: Decimal
    outflow: Decimal


class CashflowByMonthPoint(BaseModel):
    year: int
    month: int
    inflow: Decimal
    outflow: Decimal
    net_cashflow: Decimal


class CashflowStructureSlice(BaseModel):
    category_name: str
    amount: Decimal
    ratio: float


class CashflowTopCounterparty(BaseModel):
    account_object_id: str
    account_object_name: str
    total_amount: Decimal
    ratio: float


class CashflowCategoryPivotRow(BaseModel):
    flow_type: Literal["inflow", "outflow"]
    category_name: str
    monthly: dict[int, Decimal]
    grand_total: Decimal


class CashflowCategoryPivot(BaseModel):
    year: int
    rows: list[CashflowCategoryPivotRow]
    net_by_month: dict[int, Decimal]
    grand_net: Decimal


class CashflowCategory(BaseModel):
    category_id: int
    category_name: str
    flow_hint: Literal["inflow", "outflow", "both"] | None


class CashflowFund(BaseModel):
    fund_id: str
    fund_name: str


class FundBalance(BaseModel):
    fund_name: str
    bank_account_id: str | None
    balance: Decimal
    ratio: float
    fund_type: Literal["cash", "bank", "savings"] = "bank"


class FundBalanceSummary(BaseModel):
    as_of_date: date
    total_balance: Decimal
    funds: list[FundBalance]


class FundBalanceStructureSlice(BaseModel):
    fund_name: str
    balance: Decimal
    ratio: float


class FundHistoryPoint(BaseModel):
    date: date
    inflow: Decimal
    outflow: Decimal
