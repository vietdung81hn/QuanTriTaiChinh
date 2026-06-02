"""Unit tests for plan_table template definition validation."""
from __future__ import annotations

import pytest

import app.reports.handlers  # noqa: F401  (populates REGISTRY for handler_key checks)
from app.core.errors import AppError
from app.reports.template_schema import validate_report_template


def _valid_def() -> dict:
    return {
        "report_type": "plan_table",
        "datasets": [],
        "filters": [],
        "visuals": [],
        "layout": {},
        "grid": {
            "columns": {"kind": "periods", "granularity": "month"},
            "rows": [
                {"kind": "group", "key": "g1", "label": "Sec"},
                {
                    "kind": "bound",
                    "key": "r1",
                    "label": "Rev",
                    "binding": {
                        "handler_key": "ledger.account_movement",
                        "mode": "basic",
                        "params": {"account_code": "511", "side": "credit"},
                    },
                },
                {"kind": "manual", "key": "m1", "label": "Adj"},
                {"kind": "formula", "key": "f1", "label": "Net", "formula": "=A2+A3"},
            ],
        },
    }


def test_valid_plan_table_passes():
    validate_report_template(_valid_def())


def test_non_plan_table_skips_grid_validation():
    validate_report_template({"datasets": [], "filters": [], "visuals": [], "layout": {}})


def test_missing_required_keys_rejected():
    with pytest.raises(AppError):
        validate_report_template({"datasets": []})


def test_unknown_handler_key_rejected():
    d = _valid_def()
    d["grid"]["rows"][1]["binding"]["handler_key"] = "nope.unknown"
    with pytest.raises(AppError):
        validate_report_template(d)


def test_missing_required_param_rejected():
    d = _valid_def()
    d["grid"]["rows"][1]["binding"]["params"] = {"side": "credit"}  # no account_code
    with pytest.raises(AppError):
        validate_report_template(d)


def test_bad_enum_value_rejected():
    d = _valid_def()
    d["grid"]["rows"][1]["binding"]["params"]["side"] = "sideways"
    with pytest.raises(AppError):
        validate_report_template(d)


def test_advanced_mode_validates_compiler_conditions():
    d = _valid_def()
    d["grid"]["rows"][1]["binding"] = {
        "handler_key": "ledger.account_movement",
        "mode": "advanced",
        "conditions": {
            "op": "AND",
            "aggregate": "SUM",
            "measure_column": "credit",
            "conditions": [
                {"dimension": "account_number", "operator": "like", "value": "511"},
            ],
        },
    }
    validate_report_template(d)


def test_advanced_mode_rejects_bad_conditions():
    d = _valid_def()
    d["grid"]["rows"][1]["binding"] = {
        "handler_key": "ledger.account_movement",
        "mode": "advanced",
        "conditions": {
            "op": "AND",
            "aggregate": "MEDIAN",
            "measure_column": "credit",
            "conditions": [
                {"dimension": "account_number", "operator": "like", "value": "511"},
            ],
        },
    }
    with pytest.raises(AppError):
        validate_report_template(d)


def test_duplicate_row_key_rejected():
    d = _valid_def()
    d["grid"]["rows"][2]["key"] = "r1"
    with pytest.raises(AppError):
        validate_report_template(d)


def test_unknown_row_kind_rejected():
    d = _valid_def()
    d["grid"]["rows"][0]["kind"] = "chart"
    with pytest.raises(AppError):
        validate_report_template(d)
