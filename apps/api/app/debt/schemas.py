from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class DebtFilter(BaseModel):
    debt_type: Literal["receivable", "payable", "all"] = "all"
    status: Literal["outstanding", "paid", "all"] = "all"
    account_object_id: str | None = None
    year: int | None = None
    month: int | None = None
    date_from: date | None = None
    date_to: date | None = None
    q: str | None = None
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=50, ge=1, le=500)


class DebtItem(BaseModel):
    ref_date: datetime
    created_by: str | None
    debt_type: Literal["receivable", "payable"]
    status: Literal["outstanding", "paid", "overdue"]
    contract_code: str | None
    ref_no: str | None
    account_object_name: str | None
    amount: Decimal
    after_adjustment: None = None
    paid_amount: Decimal
    remaining: Decimal
    due_date: datetime | None
    description: str | None
    note: str | None
    # Supplemental fields — user-entered, stored in report_supplemental_data (scope="row")
    collection_month: str | None = None   # YYYY-MM, display as "Tháng thanh toán"
    manual_paid: Decimal | None = None    # display as "Số tiền thanh toán", does NOT affect remaining
    row_key: str = ""                     # "{ref_id}|{account_object_id}", for PUT /supplemental


class DebtItemPage(BaseModel):
    items: list[DebtItem]
    total: int
    page: int
    page_size: int


class DebtSummary(BaseModel):
    total_receivable: Decimal
    total_payable: Decimal
    net_debt: Decimal


class DebtDashboard(BaseModel):
    period_year: int
    opening_receivable: Decimal
    incurred_receivable: Decimal
    collected: Decimal
    closing_receivable: Decimal
    opening_payable: Decimal
    incurred_payable: Decimal
    paid: Decimal
    closing_payable: Decimal
    net_debt_closing: Decimal


class DebtByCustomer(BaseModel):
    account_object_id: str
    account_object_name: str
    opening_balance: Decimal
    opening_balance_oc: Decimal = Decimal(0)
    incurred: Decimal
    incurred_oc: Decimal = Decimal(0)
    collected: Decimal
    collected_oc: Decimal = Decimal(0)
    closing_balance: Decimal
    closing_balance_oc: Decimal = Decimal(0)


class DebtScheduleKpi(BaseModel):
    expected_inflow: Decimal
    expected_outflow: Decimal
    net_expected: Decimal
    overdue_count: int


class DebtScheduleEvent(BaseModel):
    due_date: date
    account_object_name: str | None
    amount: Decimal
    debt_type: Literal["receivable", "payable"]
    ref_no: str | None
    description: str | None = None
    is_overdue: bool
