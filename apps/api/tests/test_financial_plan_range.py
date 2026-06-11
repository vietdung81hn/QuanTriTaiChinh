"""Tests for the financial plan *range* (khoảng tháng→tháng, vắt qua nhiều năm).

Gọi thẳng `_save_plan_range_impl` / `_compute_plan_range` (bỏ qua HTTP + RBAC).
`_get_sql_conn` trả None vì tenant không có datasource → actuals rỗng (đủ để kiểm KH).

Bao phủ:
- Khoảng trong 1 năm: lưu/đọc giữ nguyên giá trị (tương thích hành vi cũ).
- Khoảng vắt 2 năm: ghi đúng vào 2 kế hoạch năm; đọc trả period_key cả 2 năm.
- Lưu một phần năm: không xoá các tháng NGOÀI khoảng đã có.
- Năm chưa có kế hoạch: được tạo khi lưu.
"""
from __future__ import annotations

from decimal import Decimal
from uuid import UUID, uuid4

import pytest
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.financial import routes as fin_routes
from app.financial.models import FinancialPlan, FinancialPlanRow
from app.financial.schemas import (
    AccountConfigItem,
    FinancialDataRowIn,
    FinancialPlanRangeSaveRequest,
)


class _Row:
    def __init__(self, month, debit, credit):
        self.month = month
        self.debit_total = debit
        self.credit_total = credit


class _Result:
    def __init__(self, rows):
        self._rows = rows

    def fetchall(self):
        return self._rows


class _FakeConn:
    """SQL Server giả: chỉ năm 2026 có phát sinh — T2 credit=500 (bất kể account)."""

    def execute(self, sql, *params):
        year = params[1]
        return _Result([_Row(2, 0, 500)] if year == 2026 else [])

    def close(self):
        pass


def _set_tenant(db: Session, tid: UUID | str) -> None:
    db.execute(text("SELECT set_config('app.tenant_id', :tid, false)"), {"tid": str(tid)})


@pytest.fixture
def tenant_id() -> UUID:
    return uuid4()


@pytest.fixture
def tenant_session(db_session: Session, tenant_id: UUID) -> Session:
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
    return db_session


def _data_row(name: str, plan: dict[int, Decimal], sort_order: int = 0) -> FinancialDataRowIn:
    return FinancialDataRowIn(row_type="data", sort_order=sort_order, name=name, plan=plan)


def _save(db: Session, tid: UUID, fy, fm, ty, tm, rows):
    body = FinancialPlanRangeSaveRequest(
        from_year=fy, from_month=fm, to_year=ty, to_month=tm, rows=rows,
    )
    return fin_routes._save_plan_range_impl(body, db, tid)


def test_single_year_range_roundtrip(tenant_session: Session, tenant_id: UUID):
    out = _save(
        tenant_session, tenant_id, 2025, 1, 2025, 12,
        [_data_row("Doanh thu", {202501: Decimal("100"), 202506: Decimal("600"), 202512: Decimal("1200")})],
    )
    assert (out.from_year, out.from_month, out.to_year, out.to_month) == (2025, 1, 2025, 12)
    row = out.rows[0]
    assert row.plan[202501] == Decimal("100.00")
    assert row.plan[202506] == Decimal("600.00")
    assert row.plan[202512] == Decimal("1200.00")

    reloaded = fin_routes._compute_plan_range(tenant_session, tenant_id, 2025, 1, 2025, 12)
    assert reloaded.rows[0].plan[202512] == Decimal("1200.00")


def test_cross_year_writes_two_plans(tenant_session: Session, tenant_id: UUID):
    _save(
        tenant_session, tenant_id, 2025, 10, 2026, 3,
        [_data_row("Doanh thu", {
            202510: Decimal("10"), 202511: Decimal("11"), 202512: Decimal("12"),
            202601: Decimal("21"), 202602: Decimal("22"), 202603: Decimal("23"),
        })],
    )

    # Hai kế hoạch năm được tạo
    plan2025 = tenant_session.scalar(select(FinancialPlan).where(
        FinancialPlan.tenant_id == str(tenant_id), FinancialPlan.year == 2025))
    plan2026 = tenant_session.scalar(select(FinancialPlan).where(
        FinancialPlan.tenant_id == str(tenant_id), FinancialPlan.year == 2026))
    assert plan2025 is not None and plan2026 is not None

    r2025 = tenant_session.scalars(select(FinancialPlanRow).where(FinancialPlanRow.plan_id == plan2025.id)).all()
    r2026 = tenant_session.scalars(select(FinancialPlanRow).where(FinancialPlanRow.plan_id == plan2026.id)).all()
    assert r2025[0].m10 == Decimal("10.00") and r2025[0].m12 == Decimal("12.00")
    assert r2025[0].m01 is None  # tháng ngoài khoảng của 2025
    assert r2026[0].m01 == Decimal("21.00") and r2026[0].m03 == Decimal("23.00")
    assert r2026[0].m04 is None

    out = fin_routes._compute_plan_range(tenant_session, tenant_id, 2025, 10, 2026, 3)
    plan = out.rows[0].plan
    assert plan[202510] == Decimal("10.00")
    assert plan[202601] == Decimal("21.00")
    assert plan[202603] == Decimal("23.00")


def test_partial_range_preserves_out_of_range_months(tenant_session: Session, tenant_id: UUID):
    # Lưu cả năm 2025 trước
    _save(
        tenant_session, tenant_id, 2025, 1, 2025, 12,
        [_data_row("Doanh thu", {m_key: Decimal("5") for m_key in
                                 (202501, 202502, 202503, 202504, 202505, 202506,
                                  202507, 202508, 202509, 202510, 202511, 202512)})],
    )
    # Lưu lại chỉ khoảng Th10/2025 → Th3/2026 với giá trị mới cho Th10–12/2025
    _save(
        tenant_session, tenant_id, 2025, 10, 2026, 3,
        [_data_row("Doanh thu", {
            202510: Decimal("99"), 202511: Decimal("99"), 202512: Decimal("99"),
            202601: Decimal("7"),
        })],
    )

    plan2025 = tenant_session.scalar(select(FinancialPlan).where(
        FinancialPlan.tenant_id == str(tenant_id), FinancialPlan.year == 2025))
    row = tenant_session.scalars(select(FinancialPlanRow).where(FinancialPlanRow.plan_id == plan2025.id)).all()[0]
    # Tháng ngoài khoảng (T1–T9/2025) giữ nguyên giá trị cũ = 5
    assert row.m01 == Decimal("5.00")
    assert row.m09 == Decimal("5.00")
    # Tháng trong khoảng được ghi đè = 99
    assert row.m10 == Decimal("99.00")
    assert row.m12 == Decimal("99.00")


def test_missing_year_empty_then_created(tenant_session: Session, tenant_id: UUID):
    # Chưa có kế hoạch nào — xem khoảng vắt 2 năm: rỗng nhưng không lỗi
    out = fin_routes._compute_plan_range(tenant_session, tenant_id, 2025, 11, 2026, 2)
    assert out.rows == []

    # Lưu → tạo cả 2 năm
    _save(
        tenant_session, tenant_id, 2025, 11, 2026, 2,
        [_data_row("Chi phí", {202511: Decimal("1"), 202602: Decimal("2")})],
    )
    for y in (2025, 2026):
        assert tenant_session.scalar(select(FinancialPlan).where(
            FinancialPlan.tenant_id == str(tenant_id), FinancialPlan.year == y)) is not None


def test_plan_year_actuals_mapped_to_period_key(tenant_session: Session, tenant_id: UUID, monkeypatch):
    """Pass 1: năm CÓ kế hoạch — TT từ SQL Server phải gắn đúng period_key."""
    monkeypatch.setattr(fin_routes, "_get_sql_conn", lambda db, tid: _FakeConn())
    _save(
        tenant_session, tenant_id, 2026, 1, 2026, 12,
        [FinancialDataRowIn(
            row_type="data", sort_order=0, name="Doanh thu",
            account_config=[AccountConfigItem(account_code="511", side="credit", sign=1)],
            plan={202601: Decimal("100")},
        )],
    )
    out = fin_routes._compute_plan_range(tenant_session, tenant_id, 2026, 1, 2026, 12)
    row = out.rows[0]
    assert row.actual[202602] == Decimal("500"), f"actual keys = {list(row.actual.keys())}"


def test_missing_year_shows_actuals_from_sqlserver(tenant_session: Session, tenant_id: UUID, monkeypatch):
    monkeypatch.setattr(fin_routes, "_get_sql_conn", lambda db, tid: _FakeConn())
    # Chỉ tạo kế hoạch 2025 (có account_config) — 2026 chưa có kế hoạch
    _save(
        tenant_session, tenant_id, 2025, 1, 2025, 12,
        [FinancialDataRowIn(
            row_type="data", sort_order=0, name="Doanh thu",
            account_config=[AccountConfigItem(account_code="511", side="credit", sign=1)],
            plan={202501: Decimal("100")},
        )],
    )
    # Xem khoảng vắt sang 2026 (chưa có kế hoạch)
    out = fin_routes._compute_plan_range(tenant_session, tenant_id, 2025, 12, 2026, 3)
    row = out.rows[0]
    assert 202602 not in row.plan          # KH năm 2026 để trống
    assert row.actual[202602] == Decimal("500")  # nhưng TT vẫn lấy từ SQL Server
