from __future__ import annotations

from datetime import date
from decimal import Decimal
from uuid import uuid4

import pytest

from app.core.errors import AppError
from app.financial_statements import routes
from app.financial_statements import sqlserver
from app.financial_statements.schemas import FinancialStatementCode, FinancialStatementFilters
from app.users.models import User


class _Cursor:
    def __init__(self, rows=None, columns=None, error: Exception | None = None):
        self._rows = rows or []
        self.description = [(name,) for name in (columns or [])]
        self.error = error
        self.executed_sql = None
        self.executed_params = None

    def execute(self, sql, params):
        self.executed_sql = sql
        self.executed_params = params
        if self.error:
            raise self.error
        return self

    def fetchall(self):
        return self._rows


class _Conn:
    def __init__(self, cursor: _Cursor):
        self._cursor = cursor

    def cursor(self):
        return self._cursor


def _catalog_row(**overrides):
    base = {
        "RefID": "ref-1",
        "IsIncludedB02": True,
        "IsIncludedB03": True,
        "IsIncludedF01": False,
    }
    base.update(overrides)
    return tuple(base.values()), list(base.keys())


def _statement_row(report_type: str, item_code: str, name: str, amount=100, prev=50, **overrides):
    base = {
        "ReportDetailID": "detail-1",
        "RefID": None,
        "ReportType": report_type,
        "ItemID": f"item-{report_type}-{item_code}",
        "ItemCode": item_code,
        "ItemName": name,
        "ItemNameEnglish": None,
        "ItemIndex": 1,
        "Description": "V.1",
        "Category": 0,
        "FormulaType": 0,
        "FormulaFrontEnd": None,
        "Formula": None,
        "Amount": Decimal(str(amount)),
        "PrevAmount": Decimal(str(prev)),
        "Hidden": False,
        "IsBold": False,
        "IsItalic": False,
        "SortOrder": 0,
    }
    base.update(overrides)
    return tuple(base.values()), list(base.keys())


def _f01_row(account_number: str, name: str, is_parent=False):
    base = {
        "ReportDetailID": "detail-f01",
        "RefID": None,
        "AccountNumber": account_number,
        "AccountName": name,
        "AccountNameEnglish": None,
        "AccountCategoryKind": 0,
        "AccountID": f"account-{account_number}",
        "ParentID": None,
        "IsParent": is_parent,
        "Grade": 1 if is_parent else 2,
        "AccountKind": 0,
        "SortOrder": 1,
        "OpeningDebitAmount": Decimal("10"),
        "OpeningCreditAmount": Decimal("0"),
        "DebitAmount": Decimal("20"),
        "CreditAmount": Decimal("5"),
        "ClosingDebitAmount": Decimal("25"),
        "ClosingCreditAmount": Decimal("0"),
    }
    return tuple(base.values()), list(base.keys())


def test_catalog_returns_four_static_tabs_and_saved_counts():
    row, columns = _catalog_row(IsIncludedF01=True)
    cursor = _Cursor(rows=[row], columns=columns)
    result = sqlserver.get_catalog(_Conn(cursor))

    assert [item.code for item in result.items] == [
        FinancialStatementCode.B01A_DNN,
        FinancialStatementCode.B02_DNN,
        FinancialStatementCode.B03_DNN,
        FinancialStatementCode.F01_DNN,
    ]
    counts = {item.code: item.saved_report_count for item in result.items}
    assert counts[FinancialStatementCode.B01A_DNN] == 1
    assert counts[FinancialStatementCode.F01_DNN] == 1
    assert all(item.available for item in result.items)


def test_run_b02_filters_report_type_and_normalizes_amount_columns():
    row_b01, columns = _statement_row("1", "100", "TAI SAN")
    row_b02, _ = _statement_row("2", "10", "Doanh thu thuan", amount=-123, prev=456)
    cursor = _Cursor(rows=[row_b01, row_b02], columns=columns)
    result = sqlserver.run_report(
        _Conn(cursor),
        FinancialStatementCode.B02_DNN,
        FinancialStatementFilters(year=2026),
    )

    assert result.report_code == FinancialStatementCode.B02_DNN
    assert result.source.procedure == "Proc_GL_CreateFRReportDetail"
    assert len(result.rows) == 1
    assert result.rows[0].code == "10"
    assert result.rows[0].values["current_year"] == Decimal("-123")
    assert result.rows[0].values["previous_year"] == Decimal("456")


def test_run_b01a_uses_ending_and_beginning_amount_columns():
    row, columns = _statement_row("1", "100", "Tong cong tai san", amount=900, prev=800)
    cursor = _Cursor(rows=[row], columns=columns)
    result = sqlserver.run_report(
        _Conn(cursor),
        FinancialStatementCode.B01A_DNN,
        FinancialStatementFilters(year=2026),
    )

    assert result.report_code == FinancialStatementCode.B01A_DNN
    amount_columns = [column.key for column in result.columns if column.type == "amount"]
    assert amount_columns == ["ending_amount", "beginning_amount"]
    assert result.rows[0].values["ending_amount"] == Decimal("900")
    assert result.rows[0].values["beginning_amount"] == Decimal("800")


def test_run_b03_uses_direct_method_note_and_default_period():
    row, columns = _statement_row("3", "50", "Luu chuyen tien thuan")
    cursor = _Cursor(rows=[row], columns=columns)
    result = sqlserver.run_report(
        _Conn(cursor),
        FinancialStatementCode.B03_DNN,
        FinancialStatementFilters(year=2026),
    )

    assert result.method_note == "Theo phuong phap truc tiep"
    assert result.subtitle == "Nam 2026"
    assert result.rows[0].values["current_year"] == Decimal("100")


def test_run_f01_normalizes_account_balance_columns():
    row, columns = _f01_row("111", "Tien mat", is_parent=True)
    cursor = _Cursor(rows=[row], columns=columns)
    result = sqlserver.run_report(
        _Conn(cursor),
        FinancialStatementCode.F01_DNN,
        FinancialStatementFilters(year=2026, from_date=date(2026, 1, 1), to_date=date(2026, 6, 30)),
    )

    assert result.source.procedure == "Proc_GL_CreateFRF01ReportDetail"
    assert result.subtitle == "Tu ngay 2026-01-01 den ngay 2026-06-30"
    assert result.rows[0].kind == "section"
    assert result.rows[0].account_number == "111"
    assert result.rows[0].values["opening_debit"] == Decimal("10")
    assert result.rows[0].values["arising_credit"] == Decimal("5")
    assert result.rows[0].values["closing_debit"] == Decimal("25")


def test_permission_error_is_classified_without_raw_sql_detail():
    cursor = _Cursor(error=Exception("The EXECUTE permission was denied on object Proc_X"))

    with pytest.raises(AppError) as exc_info:
        sqlserver.get_catalog(_Conn(cursor))

    assert exc_info.value.code == "permission_denied"
    assert exc_info.value.message == "SQL Server report query failed"
    assert "Proc_X" not in exc_info.value.message


def test_get_tid_uses_actor_tenant_for_regular_user():
    tenant_id = uuid4()
    actor = User(
        id=uuid4(),
        tenant_id=tenant_id,
        email="user@example.com",
        full_name="User",
        password_hash="x",
        is_internal_admin=False,
    )

    assert routes._get_tid(actor=actor, db=object()) == tenant_id


def test_get_tid_requires_explicit_tenant_for_internal_admin():
    actor = User(
        id=uuid4(),
        tenant_id=None,
        email="admin@example.com",
        full_name="Admin",
        password_hash="x",
        is_internal_admin=True,
    )

    with pytest.raises(AppError) as exc_info:
        routes._get_tid(actor=actor, db=object())

    assert exc_info.value.code == "tenant_context_required"


def test_get_tid_sets_context_for_internal_admin(monkeypatch):
    tenant_id = uuid4()
    user_id = uuid4()
    calls = []
    actor = User(
        id=user_id,
        tenant_id=None,
        email="admin@example.com",
        full_name="Admin",
        password_hash="x",
        is_internal_admin=True,
    )

    def fake_set_app_context(db, **kwargs):
        calls.append((db, kwargs))

    monkeypatch.setattr(routes, "set_app_context", fake_set_app_context)

    db = object()
    assert routes._get_tid(tenant_id=tenant_id, actor=actor, db=db) == tenant_id
    assert calls == [
        (
            db,
            {"user_id": user_id, "tenant_id": tenant_id, "is_internal_admin": True},
        )
    ]
