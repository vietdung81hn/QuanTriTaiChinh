from decimal import Decimal

import pytest

from app.ai_analysis import tools
from app.cashflow.schemas import CashflowSummary
from app.core.errors import AppError
from app.debt.schemas import DebtFilter, DebtItemPage


def test_dump_serializes_decimal_and_models():
    model = CashflowSummary(total_inflow=Decimal("10.5"), total_outflow=Decimal("2"), net_cashflow=Decimal("8.5"))
    dumped = tools._dump(model)
    # Decimals must become JSON-safe primitives.
    assert dumped["total_inflow"] in (10.5, "10.5")
    assert tools._dump([model])[0]["net_cashflow"] in (8.5, "8.5")


def test_execute_tool_unknown_raises():
    with pytest.raises(AppError):
        tools.execute_tool("does_not_exist", None, None, None, {})


def test_debt_items_caps_page_size(monkeypatch):
    captured = {}

    def fake_get_debt_items(conn, filt: DebtFilter, supp_map):
        captured["page_size"] = filt.page_size
        return DebtItemPage(items=[], total=0, page=1, page_size=filt.page_size)

    monkeypatch.setattr(tools.dd, "get_debt_items", fake_get_debt_items)
    tools.execute_tool("debt_items", None, None, None, {"page_size": 9999, "debt_type": "all"})
    assert captured["page_size"] == tools.MAX_ITEM_ROWS


def test_debt_summary_dispatches_with_filter(monkeypatch):
    captured = {}

    def fake_summary(conn, filt: DebtFilter):
        captured["debt_type"] = filt.debt_type
        from app.debt.schemas import DebtSummary

        return DebtSummary(total_receivable=Decimal("0"), total_payable=Decimal("0"), net_debt=Decimal("0"))

    monkeypatch.setattr(tools.dd, "get_debt_summary", fake_summary)
    tools.execute_tool("debt_summary", None, None, None, {"debt_type": "payable"})
    assert captured["debt_type"] == "payable"


def test_get_tool_specs_have_object_schemas():
    specs = tools.get_tool_specs()
    assert len(specs) >= 8
    for s in specs:
        assert s.parameters["type"] == "object"
        assert s.name and s.description


def _fs_report(code_value, rows):
    from datetime import datetime, timezone

    from app.financial_statements.schemas import (
        FinancialStatementCode,
        FinancialStatementReport,
        FinancialStatementRow,
        FinancialStatementSource,
    )

    return FinancialStatementReport(
        report_code=FinancialStatementCode(code_value),
        title="t",
        subtitle="s",
        columns=[],
        rows=[
            FinancialStatementRow(key=f"{code_value}-{c}", kind="detail", level=0, label=lbl, code=c, values=v)
            for c, lbl, v in rows
        ],
        source=FinancialStatementSource(procedure="p", generated_at=datetime.now(timezone.utc)),
    )


def test_financial_statement_tool_returns_compact_rows(monkeypatch):
    from app.financial_statements import service as fs_service

    rep = _fs_report(
        "B01a-DNN",
        [
            ("100", "TS ngắn hạn", {"ending_amount": Decimal("1000"), "beginning_amount": Decimal("0")}),
            (None, "(spacer)", {"ending_amount": Decimal("0"), "beginning_amount": Decimal("0")}),
        ],
    )
    monkeypatch.setattr(fs_service, "run_report", lambda conn, code, filters: rep)
    out = tools.execute_tool("financial_statement", None, None, None, {"report_code": "B01a-DNN", "year": 2025})
    assert out["report_code"] == "B01a-DNN"
    codes = [r["code"] for r in out["rows"]]
    assert "100" in codes
    assert None not in codes  # empty section/spacer row dropped


def test_financial_ratios_tool_computes_ratios(monkeypatch):
    from app.financial_statements import service as fs_service
    from app.financial_statements.schemas import FinancialStatementCode

    b01a = _fs_report(
        "B01a-DNN",
        [
            ("100", "TS NH", {"ending_amount": Decimal("1000"), "beginning_amount": Decimal("1000")}),
            ("310", "Nợ NH", {"ending_amount": Decimal("500"), "beginning_amount": Decimal("500")}),
            ("300", "Nợ PT", {"ending_amount": Decimal("700"), "beginning_amount": Decimal("700")}),
            ("440", "Tổng NV", {"ending_amount": Decimal("1000"), "beginning_amount": Decimal("1000")}),
        ],
    )
    b02 = _fs_report("B02-DNN", [("10", "DT thuần", {"current_year": Decimal("1200")})])

    def fake(conn, code, filters):
        return b01a if code == FinancialStatementCode.B01A_DNN else b02

    monkeypatch.setattr(fs_service, "run_report", fake)
    out = tools.execute_tool("financial_ratios", None, None, None, {"year": 2025, "period": "annual"})
    assert out["period"] == "annual"
    by_id = {r["id"]: r["value"] for r in out["ratios"]}
    assert by_id["current_ratio"] == 2.0  # 1000 / 500
    assert by_id["dar"] == 0.7  # 700 / 1000


def test_financial_ratios_tool_rejects_bad_period():
    with pytest.raises(AppError):
        tools.execute_tool("financial_ratios", None, None, None, {"year": 2025, "period": "weekly"})
