"""Tests for the Baseline snapshot mechanism on marketing_scenarios.

Covers the service layer (`snapshot_baseline_from_plan`, `clear_baseline_flag`,
`get_baseline_plan_rows`) and the per-(tenant, year) uniqueness constraint
added in migration 0027.
"""

from __future__ import annotations

from datetime import date
from decimal import Decimal
from uuid import UUID, uuid4

import pytest
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.marketing.models import (
    AppMonthlyPerformance,
    AppPortfolio,
    MarketingScenario,
    ScenarioLine,
)
from app.marketing.service import (
    clear_baseline_flag,
    get_baseline_plan_rows,
    snapshot_baseline_from_plan,
)


@pytest.fixture
def tenant_id() -> UUID:
    return uuid4()


@pytest.fixture
def user_id() -> UUID:
    return uuid4()


def _set_tenant(db: Session, tid: UUID | str) -> None:
    """Session-scoped tenant context (is_local=false) — persists across commits within session."""
    db.execute(text("SELECT set_config('app.tenant_id', :tid, false)"), {"tid": str(tid)})


@pytest.fixture
def tenant_session(db_session: Session, tenant_id: UUID, user_id: UUID) -> Session:
    """Seed tenant + user, set tenant context, and cleanup after.
    TRUNCATE in db_session cascades to marketing tables (FK CASCADE to tenants), so no explicit cleanup needed.
    """
    # Insert tenant với empty tenant context (tenants RLS không chặn nếu app.tenant_id rỗng)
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


def _seed_app_with_plan(
    db: Session, tenant_id: UUID, code: str, year: int, monthly_plan: dict[int, tuple[Decimal, Decimal]]
) -> UUID:
    """Tạo 1 app + dữ liệu plan cho year. monthly_plan: {month: (revenue_plan, spend_plan)}"""
    app = AppPortfolio(
        tenant_id=str(tenant_id),
        code=code,
        name=f"{code} app",
        category="iap_pure",
        monetization_model="iap",
        status="active",
    )
    db.add(app)
    db.flush()
    for month, (rev_plan, spend_plan) in monthly_plan.items():
        db.add(AppMonthlyPerformance(
            app_id=str(app.id),
            year=year,
            month=month,
            revenue_plan=rev_plan,
            spend_plan=spend_plan,
            revenue_actual=Decimal("0"),
            spend_actual=Decimal("0"),
        ))
    db.flush()
    return UUID(str(app.id))


def test_snapshot_baseline_copies_plan_to_scenario_lines(
    tenant_session: Session, tenant_id: UUID, user_id: UUID
) -> None:
    app1 = _seed_app_with_plan(
        tenant_session, tenant_id, "AUTH", 2026,
        {1: (Decimal("100000"), Decimal("20000")), 2: (Decimal("110000"), Decimal("22000"))},
    )
    app2 = _seed_app_with_plan(
        tenant_session, tenant_id, "ABS", 2026,
        {1: (Decimal("50000"), Decimal("10000"))},
    )
    sc = snapshot_baseline_from_plan(
        tenant_session, tenant_id=tenant_id, year=2026, name="Baseline 2026 v1", actor_user_id=user_id
    )
    tenant_session.commit()

    assert sc.is_baseline is True
    assert sc.baseline_for_year == 2026
    assert sc.baseline_locked_at is not None
    assert str(sc.baseline_locked_by_user_id) == str(user_id)
    assert sc.period_start == date(2026, 1, 1)
    assert sc.period_end == date(2026, 12, 31)

    lines = tenant_session.scalars(
        select(ScenarioLine.id).where(ScenarioLine.scenario_id == str(sc.id))
    ).all()
    assert len(lines) == 3  # AUTH T1, AUTH T2, ABS T1

    # Verify mapping
    rows = get_baseline_plan_rows(
        tenant_session, tenant_id=tenant_id, scenario_id=UUID(str(sc.id))
    )
    auth_t1 = next(r for r in rows if r["app_id"] == str(app1) and r["month"] == 1)
    assert auth_t1["revenue_plan"] == Decimal("100000.00")
    assert auth_t1["spend_plan"] == Decimal("20000.00")
    abs_t1 = next(r for r in rows if r["app_id"] == str(app2) and r["month"] == 1)
    assert abs_t1["revenue_plan"] == Decimal("50000.00")


def test_snapshot_baseline_conflict_same_year(
    tenant_session: Session, tenant_id: UUID, user_id: UUID
) -> None:
    _seed_app_with_plan(
        tenant_session, tenant_id, "AUTH", 2026, {1: (Decimal("100"), Decimal("10"))}
    )
    snapshot_baseline_from_plan(
        tenant_session, tenant_id=tenant_id, year=2026, name="B1", actor_user_id=user_id
    )
    tenant_session.commit()
    with pytest.raises(AppError) as exc_info:
        snapshot_baseline_from_plan(
            tenant_session, tenant_id=tenant_id, year=2026, name="B2", actor_user_id=user_id
        )
    assert exc_info.value.code == "baseline_conflict"


def test_clear_baseline_flag_keeps_scenario_and_lines(
    tenant_session: Session, tenant_id: UUID, user_id: UUID
) -> None:
    _seed_app_with_plan(
        tenant_session, tenant_id, "AUTH", 2026, {1: (Decimal("100"), Decimal("10"))}
    )
    sc = snapshot_baseline_from_plan(
        tenant_session, tenant_id=tenant_id, year=2026, name="B1", actor_user_id=user_id
    )
    sc_id = UUID(str(sc.id))
    tenant_session.commit()

    cleared = clear_baseline_flag(tenant_session, scenario_id=sc_id, tenant_id=tenant_id)
    tenant_session.commit()

    assert cleared is not None
    assert cleared.is_baseline is False
    assert cleared.baseline_for_year is None
    assert cleared.baseline_locked_at is None
    assert cleared.baseline_locked_by_user_id is None

    # Lines vẫn còn (chỉ bỏ flag)
    line_count = len(tenant_session.scalars(
        select(ScenarioLine.id).where(ScenarioLine.scenario_id == str(sc.id))
    ).all())
    assert line_count == 1

    # Sau khi clear, có thể tạo baseline mới cho cùng year
    sc2 = snapshot_baseline_from_plan(
        tenant_session, tenant_id=tenant_id, year=2026, name="B2", actor_user_id=user_id
    )
    tenant_session.commit()
    assert sc2.is_baseline is True


def test_get_baseline_plan_rows_filters_by_app_and_year(
    tenant_session: Session, tenant_id: UUID, user_id: UUID
) -> None:
    app1 = _seed_app_with_plan(
        tenant_session, tenant_id, "AUTH", 2026,
        {1: (Decimal("100"), Decimal("10")), 2: (Decimal("200"), Decimal("20"))},
    )
    _seed_app_with_plan(
        tenant_session, tenant_id, "ABS", 2026,
        {1: (Decimal("50"), Decimal("5"))},
    )
    sc = snapshot_baseline_from_plan(
        tenant_session, tenant_id=tenant_id, year=2026, name="B1", actor_user_id=user_id
    )
    tenant_session.commit()

    # Filter by app
    rows_app1 = get_baseline_plan_rows(
        tenant_session, tenant_id=tenant_id, scenario_id=UUID(str(sc.id)), app_id=app1
    )
    assert len(rows_app1) == 2
    assert all(r["app_id"] == str(app1) for r in rows_app1)

    # Filter by year (irrelevant year)
    rows_2025 = get_baseline_plan_rows(
        tenant_session, tenant_id=tenant_id, scenario_id=UUID(str(sc.id)), year=2025
    )
    assert rows_2025 == []


def test_get_baseline_plan_rows_rejects_non_baseline_scenario(
    tenant_session: Session, tenant_id: UUID
) -> None:
    # Tạo scenario thường (không phải baseline)
    sc = MarketingScenario(
        tenant_id=str(tenant_id),
        name="Regular Scenario",
        type="custom",
        version=1,
        period_start=date(2026, 1, 1),
        period_end=date(2026, 12, 31),
        is_active=False,
        is_baseline=False,
    )
    tenant_session.add(sc)
    tenant_session.commit()

    rows = get_baseline_plan_rows(
        tenant_session, tenant_id=tenant_id, scenario_id=UUID(str(sc.id))
    )
    assert rows == []  # Non-baseline → returns empty (no leak)
