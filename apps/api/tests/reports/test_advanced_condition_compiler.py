from __future__ import annotations

import pytest

import app.reports.handlers  # noqa: F401
from app.core.errors import AppError
from app.reports.handlers.compiler import compile
from app.reports.handlers.registry import get_handler


def _spec():
    spec = get_handler("ledger.account_movement")
    assert spec is not None
    return spec


def test_compile_advanced_condition_uses_whitelist_and_placeholders():
    compiled = compile(
        _spec(),
        {
            "op": "AND",
            "aggregate": "SUM",
            "measure_column": "credit",
            "conditions": [
                {"dimension": "account_number", "operator": "like", "value": "511"},
                {"dimension": "expense_item", "operator": "eq", "value": "expense-1"},
            ],
        },
    )

    assert compiled.measure_sql == "SUM(CreditAmount)"
    assert compiled.where_sql == "(AccountNumber LIKE ?) AND (ExpenseItemID = ?)"
    assert compiled.params == ["511%", "expense-1"]


def test_compile_rejects_injection_as_dimension():
    with pytest.raises(AppError):
        compile(
            _spec(),
            {
                "op": "AND",
                "aggregate": "SUM",
                "measure_column": "credit",
                "conditions": [
                    {"dimension": "AccountNumber); DROP TABLE users;--", "operator": "eq", "value": "511"},
                ],
            },
        )


def test_compile_keeps_injection_value_bound():
    compiled = compile(
        _spec(),
        {
            "op": "AND",
            "aggregate": "SUM",
            "measure_column": "credit",
            "conditions": [
                {"dimension": "account_number", "operator": "eq", "value": "511'; DROP TABLE users;--"},
            ],
        },
    )

    assert "DROP TABLE" not in compiled.where_sql
    assert compiled.params == ["511'; DROP TABLE users;--"]


def test_compile_rejects_illegal_operator_and_aggregate():
    base = {
        "op": "AND",
        "aggregate": "SUM",
        "measure_column": "credit",
        "conditions": [{"dimension": "account_number", "operator": "contains_sql", "value": "511"}],
    }
    with pytest.raises(AppError):
        compile(_spec(), base)

    bad_agg = {**base, "aggregate": "MEDIAN"}
    with pytest.raises(AppError):
        compile(_spec(), bad_agg)


def test_compile_rejects_unknown_measure():
    with pytest.raises(AppError):
        compile(
            _spec(),
            {
                "op": "AND",
                "aggregate": "SUM",
                "measure_column": "CreditAmount); DROP TABLE audit_logs;--",
                "conditions": [{"dimension": "account_number", "operator": "eq", "value": "511"}],
            },
        )
