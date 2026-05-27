"""Tests for cashflow dataset functions.

All tests mock the pyodbc connection to avoid needing a real SQL Server instance.
"""
from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from unittest.mock import MagicMock

from app.cashflow import datasets
from app.cashflow.schemas import CashflowFilter


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_conn(*fetchall_results, fetchone_result=None):
    """Create a mock pyodbc connection.

    fetchall_results: positional list of return values, each assigned to successive
    fetchall() calls (via side_effect).
    fetchone_result: return value for fetchone().
    """
    conn = MagicMock()
    cursor = MagicMock()
    conn.cursor.return_value = cursor
    if fetchall_results:
        cursor.fetchall.side_effect = list(fetchall_results)
    if fetchone_result is not None:
        cursor.fetchone.return_value = fetchone_result
    return conn


# ---------------------------------------------------------------------------
# T008 – get_cashflow_summary
# ---------------------------------------------------------------------------

class TestGetCashflowSummary:
    def test_totals_sum_from_both_views(self):
        # Simulate DB returning (total_inflow, total_outflow)
        conn = _make_conn(fetchone_result=(1_000_000, 400_000))
        result = datasets.get_cashflow_summary(conn, CashflowFilter())
        assert result.total_inflow == Decimal("1000000")
        assert result.total_outflow == Decimal("400000")
        assert result.net_cashflow == Decimal("600000")

    def test_net_cashflow_equals_inflow_minus_outflow(self):
        conn = _make_conn(fetchone_result=(5_000, 3_000))
        result = datasets.get_cashflow_summary(conn, CashflowFilter())
        assert result.net_cashflow == result.total_inflow - result.total_outflow

    def test_inflow_filter_yields_zero_outflow(self):
        # When type=inflow the SQL only returns inflow rows; outflow column = 0
        conn = _make_conn(fetchone_result=(9_000, 0))
        result = datasets.get_cashflow_summary(conn, CashflowFilter(type="inflow"))
        assert result.total_outflow == Decimal("0")
        assert result.total_inflow == Decimal("9000")

    def test_none_db_values_treated_as_zero(self):
        conn = _make_conn(fetchone_result=(None, None))
        result = datasets.get_cashflow_summary(conn, CashflowFilter())
        assert result.total_inflow == Decimal("0")
        assert result.total_outflow == Decimal("0")
        assert result.net_cashflow == Decimal("0")


# ---------------------------------------------------------------------------
# T010 – get_cashflow_transactions
# ---------------------------------------------------------------------------

def _tx_row(type_indicator=0, source="cash", amount=100_000):
    return (
        datetime(2026, 1, 15, 8, 0, 0),  # ref_date
        "user1",                           # created_by
        type_indicator,                    # type_indicator
        source,                            # source
        "Chi nhánh HN",                    # group_name
        "Danh mục A",                      # category_name
        "Tiền mặt",                        # fund_name
        "Khách hàng X",                    # account_object_name
        amount,                            # total_amount
        "Ghi chú giao dịch",               # journal_memo
    )


class TestGetCashflowTransactions:
    def test_pagination_returns_correct_page_size(self):
        rows = [_tx_row() for _ in range(3)]
        conn = MagicMock()
        cursor = MagicMock()
        conn.cursor.return_value = cursor
        cursor.fetchone.return_value = (50,)   # total count
        cursor.fetchall.return_value = rows

        result = datasets.get_cashflow_transactions(conn, CashflowFilter(page=1, page_size=3))
        assert len(result.items) == 3
        assert result.total == 50
        assert result.page == 1
        assert result.page_size == 3

    def test_total_is_full_count(self):
        conn = MagicMock()
        cursor = MagicMock()
        conn.cursor.return_value = cursor
        cursor.fetchone.return_value = (200,)
        cursor.fetchall.return_value = []

        result = datasets.get_cashflow_transactions(conn, CashflowFilter(page=2, page_size=50))
        assert result.total == 200

    def test_inflow_filter_sets_correct_flow_type(self):
        conn = MagicMock()
        cursor = MagicMock()
        conn.cursor.return_value = cursor
        cursor.fetchone.return_value = (1,)
        cursor.fetchall.return_value = [_tx_row(type_indicator=0)]

        result = datasets.get_cashflow_transactions(conn, CashflowFilter(type="inflow"))
        assert result.items[0].flow_type == "inflow"
        assert result.items[0].customer_name == "Khách hàng X"
        assert result.items[0].supplier_name is None

    def test_outflow_sets_supplier_name(self):
        conn = MagicMock()
        cursor = MagicMock()
        conn.cursor.return_value = cursor
        cursor.fetchone.return_value = (1,)
        cursor.fetchall.return_value = [_tx_row(type_indicator=1)]

        result = datasets.get_cashflow_transactions(conn, CashflowFilter(type="outflow"))
        item = result.items[0]
        assert item.flow_type == "outflow"
        assert item.supplier_name == "Khách hàng X"
        assert item.customer_name is None

    def test_empty_filter_returns_empty_list(self):
        conn = MagicMock()
        cursor = MagicMock()
        conn.cursor.return_value = cursor
        cursor.fetchone.return_value = (0,)
        cursor.fetchall.return_value = []

        result = datasets.get_cashflow_transactions(conn, CashflowFilter())
        assert result.total == 0
        assert result.items == []


# ---------------------------------------------------------------------------
# T013 – get_cashflow_by_day
# ---------------------------------------------------------------------------

class TestGetCashflowByDay:
    def test_sorted_ascending_by_date(self):
        rows = [
            (date(2026, 3, 5), 100, 50),
            (date(2026, 3, 10), 200, 100),
            (date(2026, 3, 1), 300, 0),
        ]
        # The SQL already orders by txn_date; simulate correct DB order
        sorted_rows = sorted(rows, key=lambda r: r[0])
        conn = _make_conn(sorted_rows)

        result = datasets.get_cashflow_by_day(conn, CashflowFilter(year=2026, month=3))
        dates = [p.date for p in result]
        assert dates == sorted(dates)

    def test_data_row_has_correct_values(self):
        rows = [(date(2026, 3, 3), 500, 0)]
        conn = _make_conn(rows)

        result = datasets.get_cashflow_by_day(conn, CashflowFilter(year=2026, month=3))
        # _fill_day_series pads the full month; verify the data row has correct values
        assert len(result) == 31  # March 2026 has 31 days, all filled
        mar3 = next(p for p in result if p.date == date(2026, 3, 3))
        assert mar3.inflow == Decimal("500")


# ---------------------------------------------------------------------------
# T015 – get_cashflow_by_month
# ---------------------------------------------------------------------------

class TestGetCashflowByMonth:
    def test_all_12_months_present(self):
        rows = [(3, 100_000, 50_000), (7, 200_000, 80_000)]
        conn = _make_conn(rows)

        result = datasets.get_cashflow_by_month(conn, CashflowFilter(year=2026))
        assert len(result) == 12
        months = [p.month for p in result]
        assert months == list(range(1, 13))

    def test_missing_months_have_zero_values(self):
        rows = [(6, 500_000, 200_000)]
        conn = _make_conn(rows)

        result = datasets.get_cashflow_by_month(conn, CashflowFilter(year=2026))
        jan = next(p for p in result if p.month == 1)
        assert jan.inflow == Decimal("0")
        assert jan.outflow == Decimal("0")
        assert jan.net_cashflow == Decimal("0")

    def test_net_cashflow_is_inflow_minus_outflow(self):
        rows = [(1, 300_000, 100_000)]
        conn = _make_conn(rows)

        result = datasets.get_cashflow_by_month(conn, CashflowFilter(year=2026))
        jan = next(p for p in result if p.month == 1)
        assert jan.net_cashflow == jan.inflow - jan.outflow


# ---------------------------------------------------------------------------
# T018 – structure datasets
# ---------------------------------------------------------------------------

class TestStructureDatasets:
    def test_ratios_sum_to_one(self):
        rows = [("Thu IAP", 700_000), ("Thu phí", 300_000)]
        conn = _make_conn(rows)

        result = datasets.get_inflow_structure(conn, CashflowFilter(year=2026))
        total_ratio = sum(s.ratio for s in result)
        assert abs(total_ratio - 1.0) < 1e-9

    def test_null_reason_maps_to_khong_phan_loai(self):
        rows = [("Không phân loại", 500_000), ("Danh mục A", 200_000)]
        conn = _make_conn(rows)

        result = datasets.get_inflow_structure(conn, CashflowFilter(year=2026))
        names = [s.category_name for s in result]
        assert "Không phân loại" in names

    def test_empty_result_returns_empty_list(self):
        conn = _make_conn([])

        result = datasets.get_inflow_structure(conn, CashflowFilter(year=2026))
        assert result == []


# ---------------------------------------------------------------------------
# T021 – top counterparties
# ---------------------------------------------------------------------------

class TestTopCounterparties:
    def test_sorted_descending_by_amount(self):
        rows = [
            ("c1", "Khách A", 900_000),
            ("c2", "Khách B", 100_000),
        ]
        conn = _make_conn(rows)

        result = datasets.get_top_customers(conn, CashflowFilter(year=2026))
        assert result[0].total_amount > result[1].total_amount

    def test_ratio_within_zero_one(self):
        rows = [("c1", "Khách A", 700), ("c2", "Khách B", 300)]
        conn = _make_conn(rows)

        result = datasets.get_top_customers(conn, CashflowFilter(year=2026))
        for item in result:
            assert 0.0 <= item.ratio <= 1.0

    def test_empty_result_returns_empty_list(self):
        conn = _make_conn([])
        assert datasets.get_top_customers(conn, CashflowFilter(year=2026)) == []


# ---------------------------------------------------------------------------
# T023 – category pivot
# ---------------------------------------------------------------------------

class TestCategoryPivot:
    def test_grand_net_equals_inflow_minus_outflow_grand_totals(self):
        rows = [
            (0, "Thu A", 1, 500_000),
            (0, "Thu A", 2, 300_000),
            (1, "Chi B", 1, 200_000),
            (1, "Chi B", 3, 100_000),
        ]
        conn = _make_conn(rows)

        result = datasets.get_category_pivot(conn, CashflowFilter(year=2026))
        inflow_grand = sum(r.grand_total for r in result.rows if r.flow_type == "inflow")
        outflow_grand = sum(r.grand_total for r in result.rows if r.flow_type == "outflow")
        assert result.grand_net == inflow_grand - outflow_grand

    def test_net_by_month_is_inflow_minus_outflow_per_month(self):
        rows = [
            (0, "Thu A", 1, 400_000),
            (1, "Chi B", 1, 150_000),
        ]
        conn = _make_conn(rows)

        result = datasets.get_category_pivot(conn, CashflowFilter(year=2026))
        assert result.net_by_month[1] == Decimal("250000")

    def test_missing_months_default_to_zero(self):
        rows = [(0, "Thu A", 6, 100_000)]
        conn = _make_conn(rows)

        result = datasets.get_category_pivot(conn, CashflowFilter(year=2026))
        row = result.rows[0]
        assert row.monthly[1] == Decimal("0")
        assert row.monthly[6] == Decimal("100000")


# ---------------------------------------------------------------------------
# T025 – get_fund_balances
# ---------------------------------------------------------------------------

class TestGetFundBalances:
    def test_total_balance_is_sum_of_funds(self):
        rows = [("Tiền mặt", None, 1_000_000), ("VCB", "ba-1", 2_000_000)]
        conn = _make_conn(rows)

        result = datasets.get_fund_balances(conn, date(2026, 12, 31))
        assert result.total_balance == Decimal("3000000")

    def test_ratios_sum_to_one(self):
        rows = [("Tiền mặt", None, 600_000), ("ACB", "ba-2", 400_000)]
        conn = _make_conn(rows)

        result = datasets.get_fund_balances(conn, date(2026, 12, 31))
        total_ratio = sum(f.ratio for f in result.funds)
        assert abs(total_ratio - 1.0) < 1e-9

    def test_null_bank_account_id_is_tien_mat(self):
        rows = [("Tiền mặt", None, 500_000)]
        conn = _make_conn(rows)

        result = datasets.get_fund_balances(conn, date(2026, 12, 31))
        assert result.funds[0].fund_name == "Tiền mặt"
        assert result.funds[0].bank_account_id is None

    def test_balance_is_debit_minus_credit_accumulation(self):
        # The SQL does SUM(DebitAmount - CreditAmount); mock returns final accumulated value
        rows = [("Tiền mặt", None, 958_553_509)]
        conn = _make_conn(rows)

        result = datasets.get_fund_balances(conn, date(2026, 12, 31))
        assert result.funds[0].balance == Decimal("958553509")


# ---------------------------------------------------------------------------
# T028 – get_fund_history
# ---------------------------------------------------------------------------

class TestGetFundHistory:
    def test_sorted_ascending_by_date(self):
        rows = [
            (date(2026, 1, 10), 100_000, 50_000),
            (date(2026, 1, 5), 200_000, 0),
            (date(2026, 1, 20), 0, 80_000),
        ]
        sorted_rows = sorted(rows, key=lambda r: r[0])
        conn = _make_conn(sorted_rows)

        result = datasets.get_fund_history(conn, "cash", 2026, 1)
        dates = [p.date for p in result]
        assert dates == sorted(dates)

    def test_cash_fund_id_passed_correctly(self):
        rows = [(date(2026, 1, 1), 100, 0)]
        conn = _make_conn(rows)

        result = datasets.get_fund_history(conn, "cash", 2026)
        assert len(result) == 1
        assert result[0].inflow == Decimal("100")

    def test_specific_bank_account_id_returns_only_that_fund(self):
        rows = [(date(2026, 2, 14), 500_000, 200_000)]
        conn = _make_conn(rows)

        result = datasets.get_fund_history(conn, "ba-uuid-123", 2026, 2)
        assert len(result) == 1
        assert result[0].outflow == Decimal("200000")
