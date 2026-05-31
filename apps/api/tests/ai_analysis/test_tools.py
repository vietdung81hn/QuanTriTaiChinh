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
