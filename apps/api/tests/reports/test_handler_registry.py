"""Unit tests for the report dataset-handler registry and the ledger handler.

The pyodbc connection is mocked; fetch_actuals uses ``conn.execute(sql, *params).fetchall()``
returning rows with ``.month`` / ``.debit_total`` / ``.credit_total`` attributes.
"""
from __future__ import annotations

from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock

import app.reports.handlers  # noqa: F401  (populates REGISTRY)
from app.reports.handlers.params import PeriodRange
from app.reports.handlers.registry import get_handler, list_specs


def _row(month: int, debit, credit):
    return SimpleNamespace(month=month, debit_total=debit, credit_total=credit)


def _conn(rows):
    conn = MagicMock()
    conn.execute.return_value.fetchall.return_value = rows
    return conn


def test_ledger_handler_registered():
    spec = get_handler("ledger.account_movement")
    assert spec is not None
    assert spec.required_permission == "report_builder.view"
    assert spec.source == "sqlserver"
    keys = {p.key for p in spec.param_specs}
    assert {"account_code", "side", "sign", "include_children"} <= keys
    assert spec.advanced_fn is not None
    assert {m.key for m in spec.measures} >= {"debit", "credit", "net"}


def test_list_specs_includes_ledger():
    assert any(s.key == "ledger.account_movement" for s in list_specs())


def test_ledger_credit_side_period_keys():
    spec = get_handler("ledger.account_movement")
    conn = _conn([_row(1, 0, 100), _row(2, 0, 250), _row(3, 0, 70)])
    params = {"account_code": "511", "side": "credit", "sign": 1, "include_children": True}
    out = spec.fn(conn, params, PeriodRange(2026, 1, 2026, 3))
    assert out == {202601: Decimal("100"), 202602: Decimal("250"), 202603: Decimal("70")}


def test_ledger_debit_side_with_negative_sign():
    spec = get_handler("ledger.account_movement")
    conn = _conn([_row(1, 300, 0)])
    params = {"account_code": "642", "side": "debit", "sign": -1}
    out = spec.fn(conn, params, PeriodRange(2026, 1, 2026, 1))
    assert out == {202601: Decimal("-300")}


def test_ledger_filters_months_outside_range():
    spec = get_handler("ledger.account_movement")
    conn = _conn([_row(1, 0, 100), _row(2, 0, 200), _row(3, 0, 300)])
    params = {"account_code": "511", "side": "credit"}
    out = spec.fn(conn, params, PeriodRange(2026, 2, 2026, 2))
    assert out == {202602: Decimal("200")}


def test_period_range_spans_year_boundary():
    pr = PeriodRange(2025, 11, 2026, 2)
    assert pr.periods() == [(2025, 11), (2025, 12), (2026, 1), (2026, 2)]
    assert pr.years() == [2025, 2026]
    assert pr.contains(2026, 1) and not pr.contains(2026, 3)
