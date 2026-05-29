"""Service-layer tests for debt_plans.

Covers:
- create_plan: VND auto-compute, payment_status derivation, due_date < issue_date guard
- update_plan: recompute VND and status
- add_payment / delete_payment: paid_amount roll-up + status transitions
- duplicate_plans: clones with paid_amount reset
- summary: aggregate amounts
- RLS: another tenant cannot see the plan
"""

from __future__ import annotations

from datetime import date, timedelta
from decimal import Decimal
from uuid import UUID, uuid4

import pytest
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.debt_plans import service as ds_service
from app.debt_plans.models import DebtPlan
from app.debt_plans.schemas import DebtPlanCreate, DebtPlanUpdate


def _set_tenant(db: Session, tid: UUID | str) -> None:
    db.execute(text("SELECT set_config('app.tenant_id', :tid, false)"), {"tid": str(tid)})


@pytest.fixture
def tenant_id() -> UUID:
    return uuid4()


@pytest.fixture
def user_id() -> UUID:
    return uuid4()


@pytest.fixture
def tenant_session(db_session: Session, tenant_id: UUID, user_id: UUID) -> Session:
    db_session.execute(text("SELECT set_config('app.tenant_id', '', false)"))
    db_session.execute(
        text(
            "INSERT INTO tenants (id, name, slug, status) "
            "VALUES (:id, 'Test Tenant', :slug, 'active')"
        ),
        {"id": str(tenant_id), "slug": f"t-{tenant_id.hex[:8]}"},
    )
    db_session.commit()
    _set_tenant(db_session, tenant_id)
    db_session.execute(
        text(
            "INSERT INTO users (id, tenant_id, email, full_name, password_hash, is_internal_admin) "
            "VALUES (:id, :tid, :email, 'Test User', 'x', false)"
        ),
        {"id": str(user_id), "tid": str(tenant_id), "email": f"u-{user_id.hex[:8]}@example.com"},
    )
    db_session.commit()
    yield db_session


def _make_create(**overrides) -> DebtPlanCreate:
    defaults = {
        "plan_type": "receivable",
        "account_object_id": "OBJ001",
        "account_object_code": "KH001",
        "account_object_name": "Khách hàng A",
        "description": "Thu khoản 1",
        "currency": "VND",
        "amount_original": Decimal("1000000"),
        "exchange_rate": Decimal("1"),
        "issue_date": date(2026, 5, 1),
        "due_date": date(2026, 5, 31),
    }
    defaults.update(overrides)
    return DebtPlanCreate(**defaults)


# ── create_plan ───────────────────────────────────────────────────────────────

def test_create_plan_computes_vnd_and_status(tenant_session: Session, tenant_id: UUID, user_id: UUID) -> None:
    body = _make_create(
        currency="USD",
        amount_original=Decimal("100"),
        exchange_rate=Decimal("25000"),
        due_date=date.today() + timedelta(days=10),
    )
    plan = ds_service.create_plan(tenant_session, tenant_id, user_id, body)
    tenant_session.commit()
    assert plan.amount_vnd == Decimal("2500000.00")
    assert plan.payment_status == "unpaid"
    assert plan.paid_amount == Decimal("0")


def test_create_plan_status_overdue_when_past_due(tenant_session: Session, tenant_id: UUID, user_id: UUID) -> None:
    body = _make_create(
        issue_date=date.today() - timedelta(days=30),
        due_date=date.today() - timedelta(days=1),
    )
    plan = ds_service.create_plan(tenant_session, tenant_id, user_id, body)
    tenant_session.commit()
    assert plan.payment_status == "overdue"


def test_create_plan_rejects_due_before_issue(tenant_session: Session, tenant_id: UUID, user_id: UUID) -> None:
    body = _make_create(issue_date=date(2026, 5, 31), due_date=date(2026, 5, 1))
    with pytest.raises(AppError):
        ds_service.create_plan(tenant_session, tenant_id, user_id, body)


# ── update_plan ───────────────────────────────────────────────────────────────

def test_update_plan_recomputes_vnd(tenant_session: Session, tenant_id: UUID, user_id: UUID) -> None:
    plan = ds_service.create_plan(tenant_session, tenant_id, user_id, _make_create())
    tenant_session.commit()
    upd = DebtPlanUpdate(amount_original=Decimal("2000000"), exchange_rate=Decimal("1"))
    plan = ds_service.update_plan(tenant_session, tenant_id, user_id, UUID(str(plan.id)), upd)
    tenant_session.commit()
    assert plan.amount_vnd == Decimal("2000000.00")


# ── payments roll-up ──────────────────────────────────────────────────────────

def test_payment_partial_then_paid(tenant_session: Session, tenant_id: UUID, user_id: UUID) -> None:
    plan = ds_service.create_plan(
        tenant_session, tenant_id, user_id,
        _make_create(amount_original=Decimal("1000"), due_date=date.today() + timedelta(days=10)),
    )
    tenant_session.commit()
    ds_service.add_payment(
        tenant_session, tenant_id, user_id, UUID(str(plan.id)),
        payment_date=date.today(), amount=Decimal("400"),
        method="cash", account=None, note=None,
    )
    tenant_session.commit()
    plan = tenant_session.scalar(select(DebtPlan).where(DebtPlan.id == str(plan.id)))
    assert plan.paid_amount == Decimal("400.00")
    assert plan.payment_status == "partial"

    ds_service.add_payment(
        tenant_session, tenant_id, user_id, UUID(str(plan.id)),
        payment_date=date.today(), amount=Decimal("600"),
        method="bank", account="VCB", note="hết",
    )
    tenant_session.commit()
    plan = tenant_session.scalar(select(DebtPlan).where(DebtPlan.id == str(plan.id)))
    assert plan.paid_amount == Decimal("1000.00")
    assert plan.payment_status == "paid"


def test_delete_payment_rolls_status_back(tenant_session: Session, tenant_id: UUID, user_id: UUID) -> None:
    plan = ds_service.create_plan(
        tenant_session, tenant_id, user_id,
        _make_create(amount_original=Decimal("1000"), due_date=date.today() + timedelta(days=10)),
    )
    tenant_session.commit()
    pay = ds_service.add_payment(
        tenant_session, tenant_id, user_id, UUID(str(plan.id)),
        payment_date=date.today(), amount=Decimal("1000"),
        method=None, account=None, note=None,
    )
    tenant_session.commit()
    plan = tenant_session.scalar(select(DebtPlan).where(DebtPlan.id == str(plan.id)))
    assert plan.payment_status == "paid"

    ds_service.delete_payment(tenant_session, tenant_id, UUID(str(pay.id)))
    tenant_session.commit()
    plan = tenant_session.scalar(select(DebtPlan).where(DebtPlan.id == str(plan.id)))
    assert plan.paid_amount == Decimal("0.00")
    assert plan.payment_status in ("unpaid", "overdue")


# ── duplicate ─────────────────────────────────────────────────────────────────

def test_duplicate_creates_clones_with_paid_amount_reset(
    tenant_session: Session, tenant_id: UUID, user_id: UUID
) -> None:
    p1 = ds_service.create_plan(
        tenant_session, tenant_id, user_id,
        _make_create(description="A", amount_original=Decimal("100"), due_date=date.today() + timedelta(days=5)),
    )
    p2 = ds_service.create_plan(
        tenant_session, tenant_id, user_id,
        _make_create(description="B", amount_original=Decimal("200"), due_date=date.today() + timedelta(days=10)),
    )
    tenant_session.commit()
    ds_service.add_payment(
        tenant_session, tenant_id, user_id, UUID(str(p1.id)),
        payment_date=date.today(), amount=Decimal("50"),
        method=None, account=None, note=None,
    )
    tenant_session.commit()

    cloned = ds_service.duplicate_plans(
        tenant_session, tenant_id, user_id, [UUID(str(p1.id)), UUID(str(p2.id))]
    )
    tenant_session.commit()
    assert len(cloned) == 2
    for c in cloned:
        assert c.paid_amount == Decimal("0")
        assert c.payment_status in ("unpaid", "overdue")


# ── summary ───────────────────────────────────────────────────────────────────

def test_summary_aggregates_correctly(tenant_session: Session, tenant_id: UUID, user_id: UUID) -> None:
    ds_service.create_plan(tenant_session, tenant_id, user_id, _make_create(
        plan_type="receivable", amount_original=Decimal("1000"),
        due_date=date.today() + timedelta(days=10),
    ))
    ds_service.create_plan(tenant_session, tenant_id, user_id, _make_create(
        plan_type="payable", amount_original=Decimal("600"),
        due_date=date.today() + timedelta(days=10),
    ))
    ds_service.create_plan(tenant_session, tenant_id, user_id, _make_create(
        plan_type="payable", amount_original=Decimal("500"),
        issue_date=date.today() - timedelta(days=30),
        due_date=date.today() - timedelta(days=1),
    ))
    tenant_session.commit()
    s = ds_service.summary(tenant_session, tenant_id)
    assert s["total_receivable"] == Decimal("1000.00")
    assert s["total_payable"] == Decimal("1100.00")
    assert s["total_overdue"] == Decimal("500.00")


# ── RLS ───────────────────────────────────────────────────────────────────────

def test_other_tenant_cannot_see_plans(
    db_session: Session, tenant_session: Session, tenant_id: UUID, user_id: UUID
) -> None:
    ds_service.create_plan(tenant_session, tenant_id, user_id, _make_create(description="Hidden"))
    tenant_session.commit()

    other_tid = uuid4()
    db_session.execute(text("SELECT set_config('app.tenant_id', '', false)"))
    db_session.execute(
        text(
            "INSERT INTO tenants (id, name, slug, status) "
            "VALUES (:id, 'Other', :slug, 'active')"
        ),
        {"id": str(other_tid), "slug": f"o-{other_tid.hex[:8]}"},
    )
    db_session.commit()
    _set_tenant(db_session, other_tid)
    rows, total = ds_service.list_plans(db_session, other_tid)
    assert total == 0
    assert rows == []
