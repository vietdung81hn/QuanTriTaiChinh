from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal
from uuid import UUID, uuid4

import pytest
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.financial_statements import ratios as ratios_mod
from app.financial_statements import routes
from app.financial_statements import sqlserver
from app.financial_statements.models import FinancialStatementRatioInput
from app.financial_statements.schemas import (
    FinancialStatementCode,
    FinancialStatementFilters,
    FinancialStatementReport,
    FinancialStatementRow,
    FinancialStatementSource,
    HiddenRowsIn,
    RatioInputsIn,
)
from app.users.models import User


class _Cursor:
    def __init__(self, rows=None, columns=None, error: Exception | None = None):
        self._rows = rows or []
        self.description = [(name,) for name in (columns or [])]
        self.error = error
        self.executed_sql = None
        self.executed_params = None
        self.closed = False

    def execute(self, sql, params):
        self.executed_sql = sql
        self.executed_params = params
        if self.error:
            raise self.error
        return self

    def fetchall(self):
        return self._rows

    def close(self):
        self.closed = True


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


def test_execute_rows_closes_cursor_on_success():
    cursor = _Cursor(rows=[("x",)], columns=["col"])

    rows = sqlserver._execute_rows(_Conn(cursor), "SELECT 1", ())

    assert rows == [{"col": "x"}]
    assert cursor.closed is True


def test_execute_rows_closes_cursor_on_error():
    cursor = _Cursor(error=Exception("boom"))

    with pytest.raises(AppError):
        sqlserver._execute_rows(_Conn(cursor), "SELECT 1", ())

    assert cursor.closed is True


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


def _set_ctx(db: Session, tid: UUID) -> None:
    db.execute(text("SELECT set_config('app.tenant_id', :tid, false)"), {"tid": str(tid)})


def _seed_tenant(db: Session, tid: UUID) -> None:
    db.execute(text("SELECT set_config('app.tenant_id', '', false)"))
    db.execute(
        text("INSERT INTO tenants (id, name, slug, status) VALUES (:id, 'T', :slug, 'active')"),
        {"id": str(tid), "slug": f"t-{tid.hex[:8]}"},
    )
    db.commit()
    _set_ctx(db, tid)


def _seed_permission(db: Session, key: str) -> None:
    db.execute(
        text(
            "INSERT INTO permissions (id, key, description)"
            " VALUES (uuid_generate_v4(), :key, 'x') ON CONFLICT (key) DO NOTHING"
        ),
        {"key": key},
    )
    db.commit()


def _internal_admin() -> User:
    return User(
        id=uuid4(),
        tenant_id=None,
        email=f"admin-{uuid4().hex[:8]}@example.com",
        full_name="Admin",
        password_hash="x",
        is_internal_admin=True,
    )


def test_hidden_rows_round_trip_and_full_replace(db_session: Session):
    tenant_id = uuid4()
    _seed_tenant(db_session, tenant_id)
    _seed_permission(db_session, "financial_statements.manage_hidden_rows")
    _seed_permission(db_session, "financial_statements.view")
    admin = _internal_admin()
    code = FinancialStatementCode.B01A_DNN

    out = routes.set_hidden_rows(code, HiddenRowsIn(row_keys=["a", "b", "b"]), db=db_session, actor=admin, tid=tenant_id)
    assert sorted(out.row_keys) == ["a", "b"]  # de-duplicated

    got = routes.get_hidden_rows(code, db=db_session, actor=admin, tid=tenant_id)
    assert sorted(got.row_keys) == ["a", "b"]

    # Full-replace overwrites the previous set.
    routes.set_hidden_rows(code, HiddenRowsIn(row_keys=["c"]), db=db_session, actor=admin, tid=tenant_id)
    again = routes.get_hidden_rows(code, db=db_session, actor=admin, tid=tenant_id)
    assert again.row_keys == ["c"]

    # A different report code is independent.
    other = routes.get_hidden_rows(FinancialStatementCode.B02_DNN, db=db_session, actor=admin, tid=tenant_id)
    assert other.row_keys == []


def test_hidden_rows_isolated_per_tenant(db_session: Session):
    tenant_a = uuid4()
    tenant_b = uuid4()
    _seed_tenant(db_session, tenant_a)
    _seed_tenant(db_session, tenant_b)
    _seed_permission(db_session, "financial_statements.manage_hidden_rows")
    _seed_permission(db_session, "financial_statements.view")
    admin = _internal_admin()
    code = FinancialStatementCode.B01A_DNN

    _set_ctx(db_session, tenant_a)
    routes.set_hidden_rows(code, HiddenRowsIn(row_keys=["a"]), db=db_session, actor=admin, tid=tenant_a)

    _set_ctx(db_session, tenant_b)
    got_b = routes.get_hidden_rows(code, db=db_session, actor=admin, tid=tenant_b)
    assert got_b.row_keys == []


def _ratio_report(code: FinancialStatementCode, rows: list[tuple[str, dict]]) -> FinancialStatementReport:
    return FinancialStatementReport(
        report_code=code,
        title="t",
        subtitle="s",
        columns=[],
        rows=[
            FinancialStatementRow(key=f"{code.value}-{c}", kind="detail", level=0, label="", code=c, values=v)
            for c, v in rows
        ],
        source=FinancialStatementSource(procedure="p", generated_at=datetime.now(timezone.utc)),
    )


def test_compute_period_representative_ratios():
    b01a = _ratio_report(
        FinancialStatementCode.B01A_DNN,
        [
            ("100", {"ending_amount": Decimal("1000"), "beginning_amount": Decimal("800")}),
            ("110", {"ending_amount": Decimal("100"), "beginning_amount": Decimal("100")}),
            ("120", {"ending_amount": Decimal("50"), "beginning_amount": Decimal("50")}),
            ("140", {"ending_amount": Decimal("200"), "beginning_amount": Decimal("200")}),
            ("130", {"ending_amount": Decimal("400"), "beginning_amount": Decimal("200")}),
            ("270", {"ending_amount": Decimal("2000"), "beginning_amount": Decimal("2000")}),
            ("300", {"ending_amount": Decimal("700"), "beginning_amount": Decimal("700")}),
            ("310", {"ending_amount": Decimal("500"), "beginning_amount": Decimal("500")}),
            ("311", {"ending_amount": Decimal("300"), "beginning_amount": Decimal("100")}),
            ("400", {"ending_amount": Decimal("1000"), "beginning_amount": Decimal("1000")}),
            ("411a", {"ending_amount": Decimal("1000000"), "beginning_amount": Decimal("1000000")}),
            ("440", {"ending_amount": Decimal("1000"), "beginning_amount": Decimal("1000")}),
        ],
    )
    b02 = _ratio_report(
        FinancialStatementCode.B02_DNN,
        [
            ("10", {"current_year": Decimal("1200")}),
            ("11", {"current_year": Decimal("600")}),
            ("20", {"current_year": Decimal("600")}),
            ("23", {"current_year": Decimal("30")}),
            ("50", {"current_year": Decimal("300")}),
            ("60", {"current_year": Decimal("120")}),
        ],
    )

    r = ratios_mod.compute_period(b01a, b02, days=365, manual={"price": Decimal("240")})

    assert r["current_ratio"] == Decimal("1000") / Decimal("500")  # 2.0
    assert r["quick_ratio"] == (Decimal("1000") - Decimal("200")) / Decimal("500")  # 1.6
    assert r["dar"] == Decimal("700") / Decimal("1000")  # 0.7
    assert r["receivable_turnover"] == Decimal("1200") / Decimal("300")  # avg(200,400)=300 -> 4
    assert r["ros"] == Decimal("120") / Decimal("1200")  # 0.1
    assert r["shares"] == Decimal("100")  # 1,000,000 / 10,000
    assert r["eps"] == Decimal("120") / Decimal("100")  # 1.2
    assert r["pe"] == Decimal("240") / (Decimal("120") / Decimal("100"))  # 200


def test_compute_period_zero_denominator_returns_none():
    b01a = _ratio_report(
        FinancialStatementCode.B01A_DNN,
        [("100", {"ending_amount": Decimal("1000"), "beginning_amount": Decimal("1000")})],
    )  # no code 310 -> current liabilities 0
    b02 = _ratio_report(FinancialStatementCode.B02_DNN, [])
    r = ratios_mod.compute_period(b01a, b02, days=365, manual={})
    assert r["current_ratio"] is None
    assert r["tie"] is None  # interest expense (23) missing -> 0 denom


def test_ratio_inputs_round_trip_and_filtering(db_session: Session):
    tenant_id = uuid4()
    _seed_tenant(db_session, tenant_id)
    _seed_permission(db_session, "financial_statements.edit_ratio_inputs")
    admin = _internal_admin()

    out = routes.set_ratio_inputs(
        RatioInputsIn(year=2026, period_key="m01", values={"price": Decimal("12345"), "bogus": Decimal("1")}),
        db=db_session,
        actor=admin,
        tid=tenant_id,
    )
    assert out.values == {"price": Decimal("12345")}  # unknown metric filtered out

    stored = db_session.scalars(
        select(FinancialStatementRatioInput.value)
        .where(FinancialStatementRatioInput.tenant_id == tenant_id)
        .where(FinancialStatementRatioInput.metric_key == "price")
    ).all()
    assert stored == [Decimal("12345.0000")]

    # Overwrite updates the same row.
    routes.set_ratio_inputs(
        RatioInputsIn(year=2026, period_key="m01", values={"price": Decimal("999")}),
        db=db_session,
        actor=admin,
        tid=tenant_id,
    )
    again = db_session.scalars(
        select(FinancialStatementRatioInput.value).where(FinancialStatementRatioInput.tenant_id == tenant_id)
    ).all()
    assert again == [Decimal("999.0000")]


def test_set_ratio_inputs_forbidden_without_edit_permission(db_session: Session):
    tenant_id = uuid4()
    _seed_tenant(db_session, tenant_id)
    _seed_permission(db_session, "financial_statements.view")
    user = User(
        id=uuid4(),
        tenant_id=tenant_id,
        email="viewer-ratio@example.com",
        full_name="Viewer",
        password_hash="x",
        is_internal_admin=False,
    )

    with pytest.raises(AppError) as exc_info:
        routes.set_ratio_inputs(
            RatioInputsIn(year=2026, period_key="annual", values={"price": Decimal("1")}),
            db=db_session,
            actor=user,
            tid=tenant_id,
        )
    assert exc_info.value.code == "forbidden"


def test_set_hidden_rows_forbidden_without_manage_permission(db_session: Session):
    tenant_id = uuid4()
    _seed_tenant(db_session, tenant_id)
    _seed_permission(db_session, "financial_statements.view")
    user = User(
        id=uuid4(),
        tenant_id=tenant_id,
        email="viewer@example.com",
        full_name="Viewer",
        password_hash="x",
        is_internal_admin=False,
    )

    with pytest.raises(AppError) as exc_info:
        routes.set_hidden_rows(
            FinancialStatementCode.B01A_DNN,
            HiddenRowsIn(row_keys=["a"]),
            db=db_session,
            actor=user,
            tid=tenant_id,
        )

    assert exc_info.value.code == "forbidden"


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
