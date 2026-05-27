"""Tests for debt dataset functions.

All SQL Server queries are mocked via pyodbc connection mock.
PostgreSQL supplemental data is passed as a plain dict (supp_map) — no DB mock needed.
"""
from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from unittest.mock import MagicMock

import pytest

from app.debt import datasets
from app.debt.schemas import DebtFilter


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_conn(fetchone_result=None, *fetchall_results):
    """Create a mock pyodbc connection.

    fetchone_result: returned by cursor.fetchone()
    fetchall_results: successive return values for cursor.fetchall() calls
    """
    conn = MagicMock()
    cursor = MagicMock()
    conn.cursor.return_value = cursor
    if fetchone_result is not None:
        cursor.fetchone.return_value = fetchone_result
    if fetchall_results:
        cursor.fetchall.side_effect = list(fetchall_results)
    return conn


def _make_conn_multi(fetchone_results=(), fetchall_results=()):
    """Mock with multiple fetchone/fetchall results (for functions doing 2+ queries)."""
    conn = MagicMock()
    cursor = MagicMock()
    conn.cursor.return_value = cursor
    cursor.fetchone.side_effect = list(fetchone_results)
    cursor.fetchall.side_effect = list(fetchall_results)
    return conn


# ---------------------------------------------------------------------------
# T007 — get_debt_summary
# ---------------------------------------------------------------------------

class TestGetDebtSummary:
    def test_total_receivable_sums_outstanding_131(self):
        conn = _make_conn((10_000_000, 0))
        result = datasets.get_debt_summary(conn, DebtFilter())
        assert result.total_receivable == Decimal("10000000")
        assert result.total_payable == Decimal("0")
        assert result.net_debt == Decimal("10000000")

    def test_net_debt_equals_receivable_minus_payable(self):
        conn = _make_conn((8_000_000, 3_000_000))
        result = datasets.get_debt_summary(conn, DebtFilter())
        assert result.net_debt == result.total_receivable - result.total_payable

    def test_receivable_filter_yields_zero_payable(self):
        # When debt_type=receivable SQL only aggregates 131% → payable column = 0
        conn = _make_conn((5_000_000, 0))
        result = datasets.get_debt_summary(conn, DebtFilter(debt_type="receivable"))
        assert result.total_payable == Decimal("0")
        assert result.total_receivable == Decimal("5000000")

    def test_payable_filter_yields_zero_receivable(self):
        conn = _make_conn((0, 2_000_000))
        result = datasets.get_debt_summary(conn, DebtFilter(debt_type="payable"))
        assert result.total_receivable == Decimal("0")
        assert result.total_payable == Decimal("2000000")

    def test_none_values_treated_as_zero(self):
        conn = _make_conn((None, None))
        result = datasets.get_debt_summary(conn, DebtFilter())
        assert result.total_receivable == Decimal("0")
        assert result.total_payable == Decimal("0")
        assert result.net_debt == Decimal("0")


# ---------------------------------------------------------------------------
# T009 — get_debt_items
# ---------------------------------------------------------------------------

_TODAY = date.today()
_FUTURE = date(_TODAY.year + 1, 1, 1)
_PAST = date(2020, 1, 1)


def _item_row(
    ref_date=None,
    account_number="1311",
    account_object_id="1",
    amount=5_000_000,
    paid=0,
    due_date=None,
    ref_id="SA001",
):
    remaining = amount - paid
    return (
        ref_date or datetime(2026, 2, 1, 0, 0),  # 0 ref_date
        "admin",                                   # 1 created_by
        account_number,                            # 2 account_number
        str(account_object_id),                    # 3 account_object_id
        "Khách hàng A",                            # 4 account_object_name
        "HĐ-001",                                  # 5 contract_code
        "INV-001",                                 # 6 inv_no
        "Mô tả",                                   # 7 description
        None,                                      # 8 note
        due_date,                                  # 9 due_date
        amount,                                    # 10 amount
        paid,                                      # 11 paid_amount
        remaining,                                 # 12 remaining
        ref_id,                                    # 13 ref_id_str
    )


class TestGetDebtItems:
    def test_pagination_totals_correct(self):
        rows = [_item_row(ref_id=f"SA00{i}", account_object_id=i) for i in range(3)]
        conn = MagicMock()
        cursor = MagicMock()
        conn.cursor.return_value = cursor
        cursor.fetchone.return_value = (50,)
        cursor.fetchall.return_value = rows

        result = datasets.get_debt_items(conn, DebtFilter(page=1, page_size=3), {})
        assert result.total == 50
        assert result.page == 1
        assert result.page_size == 3
        assert len(result.items) == 3

    def test_receivable_debt_type_returns_receivable_items(self):
        rows = [_item_row(account_number="1311")]
        conn = MagicMock()
        cursor = MagicMock()
        conn.cursor.return_value = cursor
        cursor.fetchone.return_value = (1,)
        cursor.fetchall.return_value = rows

        result = datasets.get_debt_items(conn, DebtFilter(debt_type="receivable"), {})
        assert result.items[0].debt_type == "receivable"

    def test_payable_account_number_maps_to_payable_debt_type(self):
        rows = [_item_row(account_number="3311")]
        conn = MagicMock()
        cursor = MagicMock()
        conn.cursor.return_value = cursor
        cursor.fetchone.return_value = (1,)
        cursor.fetchall.return_value = rows

        result = datasets.get_debt_items(conn, DebtFilter(), {})
        assert result.items[0].debt_type == "payable"

    def test_remaining_equals_debit_minus_credit_not_affected_by_manual_paid(self):
        rows = [_item_row(amount=10_000_000, paid=3_000_000)]
        conn = MagicMock()
        cursor = MagicMock()
        conn.cursor.return_value = cursor
        cursor.fetchone.return_value = (1,)
        cursor.fetchall.return_value = rows

        # Even with manual_paid in supp_map, remaining should be 7_000_000
        row = rows[0]
        row_key = f"{row[13]}|{row[3]}"
        supp = {row_key: {"manual_paid": 2_000_000, "collection_month": "2026-02"}}

        result = datasets.get_debt_items(conn, DebtFilter(), supp)
        item = result.items[0]
        assert item.remaining == Decimal("7000000")
        assert item.manual_paid == Decimal("2000000")  # shown but does NOT affect remaining
        assert item.collection_month == "2026-02"

    def test_status_outstanding_when_remaining_positive_and_not_overdue(self):
        rows = [_item_row(amount=5_000_000, paid=0, due_date=_FUTURE)]
        conn = MagicMock()
        cursor = MagicMock()
        conn.cursor.return_value = cursor
        cursor.fetchone.return_value = (1,)
        cursor.fetchall.return_value = rows

        result = datasets.get_debt_items(conn, DebtFilter(), {})
        assert result.items[0].status == "outstanding"

    def test_status_overdue_when_remaining_positive_and_due_date_past(self):
        rows = [_item_row(amount=5_000_000, paid=0, due_date=_PAST)]
        conn = MagicMock()
        cursor = MagicMock()
        conn.cursor.return_value = cursor
        cursor.fetchone.return_value = (1,)
        cursor.fetchall.return_value = rows

        result = datasets.get_debt_items(conn, DebtFilter(), {})
        assert result.items[0].status == "overdue"

    def test_status_paid_when_remaining_zero_or_negative(self):
        rows = [_item_row(amount=5_000_000, paid=5_000_000)]
        conn = MagicMock()
        cursor = MagicMock()
        conn.cursor.return_value = cursor
        cursor.fetchone.return_value = (1,)
        cursor.fetchall.return_value = rows

        result = datasets.get_debt_items(conn, DebtFilter(), {})
        assert result.items[0].status == "paid"

    def test_row_without_supplemental_returns_none_fields(self):
        rows = [_item_row()]
        conn = MagicMock()
        cursor = MagicMock()
        conn.cursor.return_value = cursor
        cursor.fetchone.return_value = (1,)
        cursor.fetchall.return_value = rows

        result = datasets.get_debt_items(conn, DebtFilter(), {})
        item = result.items[0]
        assert item.collection_month is None
        assert item.manual_paid is None

    def test_row_key_format(self):
        rows = [_item_row(ref_id="SA999", account_object_id="42")]
        conn = MagicMock()
        cursor = MagicMock()
        conn.cursor.return_value = cursor
        cursor.fetchone.return_value = (1,)
        cursor.fetchall.return_value = rows

        result = datasets.get_debt_items(conn, DebtFilter(), {})
        assert result.items[0].row_key == "SA999|42"


# ---------------------------------------------------------------------------
# T011 — get_debt_dashboard
# ---------------------------------------------------------------------------

class TestGetDebtDashboard:
    def test_closing_equals_opening_plus_incurred_minus_collected(self):
        # opening=10M, incurred=5M, collected=2M → closing=13M
        conn = _make_conn((10_000_000, 5_000_000, 2_000_000, 0, 0, 0))
        result = datasets.get_debt_dashboard(conn, 2026)
        assert result.closing_receivable == Decimal("13000000")

    def test_net_debt_closing_equals_recv_minus_pay(self):
        conn = _make_conn((10_000_000, 5_000_000, 2_000_000, 0, 0, 0))
        result = datasets.get_debt_dashboard(conn, 2026)
        assert result.net_debt_closing == result.closing_receivable - result.closing_payable

    def test_period_year_matches_input(self):
        conn = _make_conn((0, 0, 0, 0, 0, 0))
        assert datasets.get_debt_dashboard(conn, 2026).period_year == 2026

    def test_payable_closing_formula(self):
        # opening_pay=3M, incurred_pay=2M, paid=1M → closing_pay=4M
        conn = _make_conn((0, 0, 0, 3_000_000, 2_000_000, 1_000_000))
        result = datasets.get_debt_dashboard(conn, 2026)
        assert result.closing_payable == Decimal("4000000")

    def test_all_zero_returns_zero_net(self):
        conn = _make_conn((0, 0, 0, 0, 0, 0))
        result = datasets.get_debt_dashboard(conn, 2026)
        assert result.net_debt_closing == Decimal("0")


# ---------------------------------------------------------------------------
# T013 — get_debt_by_customer
# ---------------------------------------------------------------------------

class TestGetDebtByCustomer:
    def _make_conn_by_customer(self, period_rows, overdue_rows=()):
        conn = MagicMock()
        cursor = MagicMock()
        conn.cursor.return_value = cursor
        cursor.fetchall.side_effect = [period_rows, list(overdue_rows)]
        return conn

    def test_closing_balance_computed_correctly(self):
        # opening=10M, incurred=5M, collected=2M → closing=13M
        period_rows = [("1", "Customer A", 10_000_000, 5_000_000, 2_000_000)]
        conn = self._make_conn_by_customer(period_rows)
        result = datasets.get_debt_by_customer(conn, 2026)
        assert len(result) == 1
        assert result[0].closing_balance == Decimal("13000000")

    def test_weight_sums_to_one(self):
        period_rows = [
            ("1", "A", 10_000_000, 0, 0),
            ("2", "B", 20_000_000, 0, 0),
            ("3", "C", 30_000_000, 0, 0),
        ]
        conn = self._make_conn_by_customer(period_rows)
        result = datasets.get_debt_by_customer(conn, 2026)
        total_weight = sum(c.weight for c in result)
        assert abs(total_weight - 1.0) < 1e-9

    def test_overdue_ratio_zero_when_closing_is_zero(self):
        # closing = opening + incurred - collected = 0
        period_rows = [("1", "A", 5_000_000, 0, 5_000_000)]
        conn = self._make_conn_by_customer(period_rows)
        result = datasets.get_debt_by_customer(conn, 2026)
        assert result[0].overdue_ratio == 0.0

    def test_overdue_merged_from_second_query(self):
        period_rows = [("1", "A", 10_000_000, 5_000_000, 0)]
        overdue_rows = [("1", 3_000_000)]
        conn = self._make_conn_by_customer(period_rows, overdue_rows)
        result = datasets.get_debt_by_customer(conn, 2026)
        assert result[0].overdue == Decimal("3000000")
        assert result[0].overdue_ratio == pytest.approx(3_000_000 / 15_000_000)

    def test_sorted_descending_by_closing_balance(self):
        period_rows = [
            ("1", "A", 5_000_000, 0, 0),
            ("2", "B", 20_000_000, 0, 0),
            ("3", "C", 10_000_000, 0, 0),
        ]
        conn = self._make_conn_by_customer(period_rows)
        result = datasets.get_debt_by_customer(conn, 2026)
        closings = [c.closing_balance for c in result]
        assert closings == sorted(closings, reverse=True)

    def test_empty_returns_empty_list(self):
        conn = self._make_conn_by_customer([])
        result = datasets.get_debt_by_customer(conn, 2026)
        assert result == []


# ---------------------------------------------------------------------------
# T015 — get_schedule_kpi
# ---------------------------------------------------------------------------

class TestGetScheduleKpi:
    def test_overdue_count_is_integer_not_sum(self):
        # 3 overdue vouchers
        conn = _make_conn((0, 0, 3))
        result = datasets.get_schedule_kpi(conn, 2026, 5, "all")
        assert isinstance(result.overdue_count, int)
        assert result.overdue_count == 3

    def test_net_expected_equals_inflow_minus_outflow(self):
        conn = _make_conn((8_000_000, 3_000_000, 0))
        result = datasets.get_schedule_kpi(conn, 2026, 5, "all")
        assert result.net_expected == result.expected_inflow - result.expected_outflow

    def test_receivable_filter_sets_outflow_zero(self):
        # SQL only aggregates 131% → outflow will be 0
        conn = _make_conn((5_000_000, 0, 1))
        result = datasets.get_schedule_kpi(conn, 2026, 5, "receivable")
        assert result.expected_outflow == Decimal("0")

    def test_overdue_count_none_treated_as_zero(self):
        conn = _make_conn((0, 0, None))
        result = datasets.get_schedule_kpi(conn, 2026, 5, "all")
        assert result.overdue_count == 0


# ---------------------------------------------------------------------------
# T017 — get_schedule_events
# ---------------------------------------------------------------------------

def _event_row(due_date, account_number="1311", amount=1_000_000):
    return (due_date, "Customer A", amount, account_number, "REF001")


class TestGetScheduleEvents:
    def test_month_view_returns_events_in_month(self):
        rows = [
            _event_row(date(2026, 5, 10)),
            _event_row(date(2026, 5, 25)),
        ]
        conn = _make_conn(None, rows)
        result = datasets.get_schedule_events(conn, 2026, 5, None, "all")
        assert len(result) == 2
        assert all(e.due_date.month == 5 for e in result)

    def test_week_view_returns_events_in_7_day_window(self):
        week_start = date(2026, 5, 11)  # Monday
        rows = [
            _event_row(date(2026, 5, 12)),
            _event_row(date(2026, 5, 15)),
        ]
        conn = _make_conn(None, rows)
        result = datasets.get_schedule_events(conn, 2026, 5, week_start, "all")
        assert len(result) == 2

    def test_is_overdue_true_when_due_date_past(self):
        rows = [_event_row(date(2020, 1, 1))]
        conn = _make_conn(None, rows)
        result = datasets.get_schedule_events(conn, 2020, 1, None, "all")
        assert result[0].is_overdue is True

    def test_is_overdue_false_when_due_date_future(self):
        future = _FUTURE
        rows = [_event_row(future)]
        conn = _make_conn(None, rows)
        result = datasets.get_schedule_events(conn, future.year, future.month, None, "all")
        assert result[0].is_overdue is False

    def test_account_number_131_maps_to_receivable(self):
        rows = [_event_row(date(2026, 5, 10), account_number="1311")]
        conn = _make_conn(None, rows)
        result = datasets.get_schedule_events(conn, 2026, 5, None, "all")
        assert result[0].debt_type == "receivable"

    def test_account_number_331_maps_to_payable(self):
        rows = [_event_row(date(2026, 5, 10), account_number="3311")]
        conn = _make_conn(None, rows)
        result = datasets.get_schedule_events(conn, 2026, 5, None, "all")
        assert result[0].debt_type == "payable"

    def test_empty_result_returns_empty_list(self):
        conn = _make_conn(None, [])
        result = datasets.get_schedule_events(conn, 2026, 5, None, "all")
        assert result == []
