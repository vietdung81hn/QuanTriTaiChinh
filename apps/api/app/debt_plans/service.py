"""Business logic for debt plans (CRUD + payments + duplication)."""

from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.debt_plans.models import DebtPlan, DebtPlanAttachment, DebtPlanPayment
from app.debt_plans.schemas import DebtPlanCreate, DebtPlanUpdate


def _quantize_money(value: Decimal) -> Decimal:
    return Decimal(value).quantize(Decimal("0.01"))


def compute_amount_vnd(amount_original: Decimal, exchange_rate: Decimal) -> Decimal:
    return _quantize_money(Decimal(amount_original) * Decimal(exchange_rate))


def derive_payment_status(
    amount_vnd: Decimal,
    paid_amount: Decimal,
    due_date: date,
    today: date | None = None,
) -> str:
    """Return one of unpaid|partial|paid|overdue based on amounts and due_date."""
    today = today or date.today()
    paid = Decimal(paid_amount or 0)
    total = Decimal(amount_vnd or 0)
    if paid >= total and total > 0:
        return "paid"
    if paid > 0:
        # partial wins over overdue while user is actively paying
        return "partial"
    if due_date < today:
        return "overdue"
    return "unpaid"


def _plan_or_404(db: Session, plan_id: UUID, tenant_id: UUID) -> DebtPlan:
    plan = db.scalar(
        select(DebtPlan).where(
            DebtPlan.id == str(plan_id),
            DebtPlan.tenant_id == str(tenant_id),
        )
    )
    if not plan:
        raise AppError("Plan not found", status_code=404, code="not_found")
    return plan


def list_plans(
    db: Session,
    tenant_id: UUID,
    *,
    plan_type: str = "all",
    status: str = "all",
    account_object_id: str | None = None,
    expense_item_id: str | None = None,
    issue_date_from: date | None = None,
    issue_date_to: date | None = None,
    due_date_from: date | None = None,
    due_date_to: date | None = None,
    q: str | None = None,
    page: int = 1,
    page_size: int = 50,
) -> tuple[list[DebtPlan], int]:
    base = select(DebtPlan).where(DebtPlan.tenant_id == str(tenant_id))
    if plan_type in ("receivable", "payable"):
        base = base.where(DebtPlan.plan_type == plan_type)
    if status in ("unpaid", "partial", "paid", "overdue"):
        base = base.where(DebtPlan.payment_status == status)
    if account_object_id:
        base = base.where(DebtPlan.account_object_id == account_object_id)
    if expense_item_id:
        base = base.where(DebtPlan.expense_item_id == expense_item_id)
    if issue_date_from:
        base = base.where(DebtPlan.issue_date >= issue_date_from)
    if issue_date_to:
        base = base.where(DebtPlan.issue_date <= issue_date_to)
    if due_date_from:
        base = base.where(DebtPlan.due_date >= due_date_from)
    if due_date_to:
        base = base.where(DebtPlan.due_date <= due_date_to)
    if q:
        like = f"%{q}%"
        base = base.where(
            or_(
                DebtPlan.description.ilike(like),
                DebtPlan.ref_code.ilike(like),
                DebtPlan.note.ilike(like),
                DebtPlan.account_object_name.ilike(like),
            )
        )

    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    page = max(int(page or 1), 1)
    page_size = max(min(int(page_size or 50), 500), 1)
    rows = db.scalars(
        base.order_by(DebtPlan.due_date.asc(), DebtPlan.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return list(rows), int(total)


def summary(db: Session, tenant_id: UUID) -> dict[str, Decimal]:
    today = date.today()
    rows = db.execute(
        select(
            DebtPlan.plan_type,
            DebtPlan.payment_status,
            DebtPlan.amount_vnd,
            DebtPlan.paid_amount,
            DebtPlan.due_date,
        ).where(DebtPlan.tenant_id == str(tenant_id))
    ).all()
    total_recv = Decimal("0")
    total_pay = Decimal("0")
    total_paid = Decimal("0")
    total_remain = Decimal("0")
    total_overdue = Decimal("0")
    for plan_type, payment_status, amount_vnd, paid_amount, due_date in rows:
        amt = Decimal(amount_vnd or 0)
        paid = Decimal(paid_amount or 0)
        remaining = amt - paid if amt > paid else Decimal("0")
        if plan_type == "receivable":
            total_recv += amt
        else:
            total_pay += amt
        total_paid += paid
        total_remain += remaining
        if payment_status == "overdue" or (payment_status != "paid" and due_date < today):
            total_overdue += remaining
    return {
        "total_receivable": _quantize_money(total_recv),
        "total_payable": _quantize_money(total_pay),
        "total_paid": _quantize_money(total_paid),
        "total_remaining": _quantize_money(total_remain),
        "total_overdue": _quantize_money(total_overdue),
    }


def create_plan(
    db: Session,
    tenant_id: UUID,
    actor_user_id: UUID,
    body: DebtPlanCreate,
) -> DebtPlan:
    if body.due_date < body.issue_date:
        raise AppError(
            "Ngày đến hạn không thể trước ngày phát sinh",
            status_code=400,
            code="invalid_dates",
        )
    amount_vnd = compute_amount_vnd(body.amount_original, body.exchange_rate)
    payment_status = derive_payment_status(amount_vnd, Decimal("0"), body.due_date)
    plan = DebtPlan(
        tenant_id=str(tenant_id),
        plan_type=body.plan_type,
        account_object_id=body.account_object_id,
        account_object_code=body.account_object_code,
        account_object_name=body.account_object_name,
        expense_item_id=body.expense_item_id,
        expense_item_code=body.expense_item_code,
        expense_item_name=body.expense_item_name,
        description=body.description,
        ref_code=body.ref_code,
        currency=body.currency,
        amount_original=body.amount_original,
        exchange_rate=body.exchange_rate,
        amount_vnd=amount_vnd,
        issue_date=body.issue_date,
        due_date=body.due_date,
        actual_payment_date=body.actual_payment_date,
        reminder_days_before=body.reminder_days_before,
        payment_status=payment_status,
        paid_amount=Decimal("0"),
        note=body.note,
        assignee_account_object_id=body.assignee_account_object_id,
        assignee_account_object_name=body.assignee_account_object_name,
        created_by=str(actor_user_id),
        updated_by=str(actor_user_id),
    )
    db.add(plan)
    db.flush()
    return plan


def update_plan(
    db: Session,
    tenant_id: UUID,
    actor_user_id: UUID,
    plan_id: UUID,
    body: DebtPlanUpdate,
) -> DebtPlan:
    plan = _plan_or_404(db, plan_id, tenant_id)
    changed = body.model_dump(exclude_unset=True)
    for field, value in changed.items():
        setattr(plan, field, value)
    # Recompute amount_vnd if amount/rate touched
    if "amount_original" in changed or "exchange_rate" in changed:
        plan.amount_vnd = compute_amount_vnd(plan.amount_original, plan.exchange_rate)
    new_status = derive_payment_status(plan.amount_vnd, plan.paid_amount, plan.due_date)
    plan.payment_status = new_status
    plan.updated_by = str(actor_user_id)
    if plan.due_date < plan.issue_date:
        raise AppError(
            "Ngày đến hạn không thể trước ngày phát sinh",
            status_code=400,
            code="invalid_dates",
        )
    db.flush()
    return plan


def delete_plan(db: Session, tenant_id: UUID, plan_id: UUID) -> None:
    plan = _plan_or_404(db, plan_id, tenant_id)
    db.delete(plan)
    db.flush()


def duplicate_plans(
    db: Session,
    tenant_id: UUID,
    actor_user_id: UUID,
    ids: list[UUID],
) -> list[DebtPlan]:
    if not ids:
        return []
    sources = db.scalars(
        select(DebtPlan).where(
            DebtPlan.id.in_([str(i) for i in ids]),
            DebtPlan.tenant_id == str(tenant_id),
        )
    ).all()
    cloned: list[DebtPlan] = []
    for src in sources:
        copy = DebtPlan(
            tenant_id=str(tenant_id),
            plan_type=src.plan_type,
            account_object_id=src.account_object_id,
            account_object_code=src.account_object_code,
            account_object_name=src.account_object_name,
            expense_item_id=src.expense_item_id,
            expense_item_code=src.expense_item_code,
            expense_item_name=src.expense_item_name,
            description=src.description,
            ref_code=src.ref_code,
            currency=src.currency,
            amount_original=src.amount_original,
            exchange_rate=src.exchange_rate,
            amount_vnd=src.amount_vnd,
            issue_date=src.issue_date,
            due_date=src.due_date,
            reminder_days_before=src.reminder_days_before,
            payment_status=derive_payment_status(src.amount_vnd, Decimal("0"), src.due_date),
            paid_amount=Decimal("0"),
            note=src.note,
            assignee_account_object_id=src.assignee_account_object_id,
            assignee_account_object_name=src.assignee_account_object_name,
            created_by=str(actor_user_id),
            updated_by=str(actor_user_id),
        )
        db.add(copy)
        cloned.append(copy)
    db.flush()
    return cloned


# ── Payments ─────────────────────────────────────────────────────────────────

def _recompute_paid(db: Session, plan: DebtPlan) -> None:
    total = db.scalar(
        select(func.coalesce(func.sum(DebtPlanPayment.amount), 0)).where(
            DebtPlanPayment.plan_id == str(plan.id),
            DebtPlanPayment.tenant_id == plan.tenant_id,
        )
    ) or Decimal("0")
    plan.paid_amount = _quantize_money(Decimal(total))
    plan.payment_status = derive_payment_status(plan.amount_vnd, plan.paid_amount, plan.due_date)


def add_payment(
    db: Session,
    tenant_id: UUID,
    actor_user_id: UUID,
    plan_id: UUID,
    payment_date: date,
    amount: Decimal,
    method: str | None,
    account: str | None,
    note: str | None,
) -> DebtPlanPayment:
    plan = _plan_or_404(db, plan_id, tenant_id)
    pay = DebtPlanPayment(
        tenant_id=str(tenant_id),
        plan_id=str(plan.id),
        payment_date=payment_date,
        amount=_quantize_money(Decimal(amount)),
        method=method,
        account=account,
        note=note,
        created_by=str(actor_user_id),
    )
    db.add(pay)
    db.flush()
    _recompute_paid(db, plan)
    db.flush()
    return pay


def delete_payment(db: Session, tenant_id: UUID, payment_id: UUID) -> UUID:
    pay = db.scalar(
        select(DebtPlanPayment).where(
            DebtPlanPayment.id == str(payment_id),
            DebtPlanPayment.tenant_id == str(tenant_id),
        )
    )
    if not pay:
        raise AppError("Payment not found", status_code=404, code="not_found")
    plan_id = UUID(str(pay.plan_id))
    plan = db.scalar(select(DebtPlan).where(DebtPlan.id == str(pay.plan_id)))
    db.delete(pay)
    db.flush()
    if plan:
        _recompute_paid(db, plan)
        db.flush()
    return plan_id


# ── Plan-detail loader (with payments + attachments) ─────────────────────────

def load_full(db: Session, plan: DebtPlan) -> dict[str, Any]:
    payments = db.scalars(
        select(DebtPlanPayment)
        .where(DebtPlanPayment.plan_id == str(plan.id))
        .order_by(DebtPlanPayment.payment_date.desc())
    ).all()
    attachments = db.scalars(
        select(DebtPlanAttachment)
        .where(DebtPlanAttachment.plan_id == str(plan.id))
        .order_by(DebtPlanAttachment.uploaded_at.desc())
    ).all()
    remaining = Decimal(plan.amount_vnd or 0) - Decimal(plan.paid_amount or 0)
    if remaining < 0:
        remaining = Decimal("0")
    return {
        "model": plan,
        "payments": list(payments),
        "attachments": list(attachments),
        "remaining": _quantize_money(remaining),
    }
