from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Literal, Optional
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


PlanType = Literal["receivable", "payable"]
PaymentStatus = Literal["unpaid", "partial", "paid", "overdue"]
PlanTypeOrAll = Literal["all", "receivable", "payable"]
PaymentStatusOrAll = Literal["all", "unpaid", "partial", "paid", "overdue"]


# ── Payments ─────────────────────────────────────────────────────────────────

class PaymentIn(BaseModel):
    payment_date: date
    amount: Decimal = Field(gt=Decimal("0"))
    method: Optional[str] = None
    account: Optional[str] = None
    note: Optional[str] = None


class PaymentOut(BaseModel):
    id: UUID
    payment_date: date
    amount: Decimal
    method: Optional[str] = None
    account: Optional[str] = None
    note: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Attachments ──────────────────────────────────────────────────────────────

class AttachmentOut(BaseModel):
    id: UUID
    filename: str
    mime_type: Optional[str] = None
    size_bytes: Optional[int] = None
    uploaded_at: datetime

    model_config = {"from_attributes": True}


# ── DebtPlan ─────────────────────────────────────────────────────────────────

class DebtPlanBase(BaseModel):
    plan_type: PlanType
    account_object_id: str
    account_object_code: Optional[str] = None
    account_object_name: Optional[str] = None
    expense_item_id: Optional[str] = None
    expense_item_code: Optional[str] = None
    expense_item_name: Optional[str] = None
    description: str
    ref_code: Optional[str] = None
    currency: str = "VND"
    amount_original: Decimal = Field(ge=Decimal("0"))
    exchange_rate: Decimal = Field(default=Decimal("1"), gt=Decimal("0"))
    issue_date: date
    due_date: date
    actual_payment_date: Optional[date] = None
    reminder_days_before: int = 3
    note: Optional[str] = None
    assignee_account_object_id: Optional[str] = None
    assignee_account_object_name: Optional[str] = None

    @field_validator("description")
    @classmethod
    def _trim_description(cls, v: str) -> str:
        v = (v or "").strip()
        if not v:
            raise ValueError("description không được để trống")
        return v


class DebtPlanCreate(DebtPlanBase):
    pass


class DebtPlanUpdate(BaseModel):
    plan_type: Optional[PlanType] = None
    account_object_id: Optional[str] = None
    account_object_code: Optional[str] = None
    account_object_name: Optional[str] = None
    expense_item_id: Optional[str] = None
    expense_item_code: Optional[str] = None
    expense_item_name: Optional[str] = None
    description: Optional[str] = None
    ref_code: Optional[str] = None
    currency: Optional[str] = None
    amount_original: Optional[Decimal] = None
    exchange_rate: Optional[Decimal] = None
    issue_date: Optional[date] = None
    due_date: Optional[date] = None
    actual_payment_date: Optional[date] = None
    reminder_days_before: Optional[int] = None
    note: Optional[str] = None
    assignee_account_object_id: Optional[str] = None
    assignee_account_object_name: Optional[str] = None


class DebtPlanOut(BaseModel):
    id: UUID
    plan_type: PlanType
    account_object_id: str
    account_object_code: Optional[str] = None
    account_object_name: Optional[str] = None
    expense_item_id: Optional[str] = None
    expense_item_code: Optional[str] = None
    expense_item_name: Optional[str] = None
    description: str
    ref_code: Optional[str] = None
    currency: str
    amount_original: Decimal
    exchange_rate: Decimal
    amount_vnd: Decimal
    issue_date: date
    due_date: date
    actual_payment_date: Optional[date] = None
    reminder_days_before: int
    payment_status: PaymentStatus
    paid_amount: Decimal
    remaining: Decimal = Decimal("0")
    note: Optional[str] = None
    assignee_account_object_id: Optional[str] = None
    assignee_account_object_name: Optional[str] = None
    payments: list[PaymentOut] = []
    attachments: list[AttachmentOut] = []
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ── List + summary ───────────────────────────────────────────────────────────

class DebtPlanListResponse(BaseModel):
    items: list[DebtPlanOut]
    total: int
    page: int
    page_size: int


class DebtPlanSummary(BaseModel):
    total_receivable: Decimal = Decimal("0")
    total_payable: Decimal = Decimal("0")
    total_paid: Decimal = Decimal("0")
    total_remaining: Decimal = Decimal("0")
    total_overdue: Decimal = Decimal("0")


# ── Misc ─────────────────────────────────────────────────────────────────────

class LookupItem(BaseModel):
    id: str
    code: Optional[str] = None
    name: Optional[str] = None


class DuplicateRequest(BaseModel):
    ids: list[UUID]


class DuplicateResult(BaseModel):
    created: int
    ids: list[UUID]


class ImportRowError(BaseModel):
    row: int
    message: str


class ImportResult(BaseModel):
    created: int
    errors: list[ImportRowError] = []
