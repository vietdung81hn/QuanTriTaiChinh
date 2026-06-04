"""Tests for compute.audit_account — mocks the pyodbc connection."""
from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import MagicMock

from app.financial import compute


def _result(*, fetchone=None, fetchall=None):
    r = MagicMock()
    r.fetchone.return_value = fetchone
    r.fetchall.return_value = fetchall or []
    return r


def _conn(results):
    conn = MagicMock()
    conn.execute.side_effect = results
    return conn


def test_audit_account_totals_net_and_corr_breakdown():
    totals = SimpleNamespace(d=32554488521, c=51320598529)
    corr = [
        SimpleNamespace(corr="911", d=0, c=49950541672),
        SimpleNamespace(corr="131", d=32554488521, c=1370056857),
    ]
    name = SimpleNamespace(AccountName="Doanh thu bán hàng hóa ( Chiết khấu- Phí sàn) ")
    conn = _conn([_result(fetchone=totals), _result(fetchall=corr), _result(fetchone=name)])

    out = compute.audit_account(
        conn, {"account_code": "5111", "side": "net", "sign": 1, "include_children": False}, 2026
    )

    assert out["debit_total"] == 32554488521.0
    assert out["credit_total"] == 51320598529.0
    assert out["net"] == 32554488521.0 - 51320598529.0
    assert out["side"] == "net"
    # by_corr separates closing (911) from real business (131)
    assert out["by_corr"][0]["corr"] == "911"
    assert out["by_corr"][1]["corr"] == "131"
    assert out["account_name"].startswith("Doanh thu bán hàng hóa")


def test_audit_account_include_children_uses_like_and_skips_name_lookup():
    conn = _conn([_result(fetchone=SimpleNamespace(d=0, c=0)), _result(fetchall=[])])

    out = compute.audit_account(
        conn, {"account_code": "642", "side": "debit", "sign": 1, "include_children": True}, 2026
    )

    # No third query (account name) when include_children is on.
    assert conn.execute.call_count == 2
    first_sql = conn.execute.call_args_list[0].args[0]
    assert "LIKE" in first_sql
    assert conn.execute.call_args_list[0].args[1] == "642%"
    assert out["include_children"] is True


def test_audit_account_no_conn_returns_zeros():
    out = compute.audit_account(None, {"account_code": "511", "side": "credit"}, 2026)
    assert out["debit_total"] == 0.0
    assert out["credit_total"] == 0.0
    assert out["by_corr"] == []


def test_audit_account_swallows_query_errors():
    conn = MagicMock()
    conn.execute.side_effect = Exception("db down")
    out = compute.audit_account(conn, {"account_code": "511", "side": "credit"}, 2026)
    assert out["debit_total"] == 0.0
    assert out["by_corr"] == []
