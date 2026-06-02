"""Runner test for the plan_table read-only path (Phase 1).

Uses a real DB template row + an internal-admin actor (all permissions) and
monkeypatches the SQL Server connection with a mock.
"""
from __future__ import annotations

from contextlib import contextmanager
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

import pytest
from sqlalchemy import text
from sqlalchemy.orm import Session

import app.reports.handlers  # noqa: F401  (populates REGISTRY)
from app.rbac.models import Permission
from app.reports import runner as runner_module
from app.reports.handlers.params import PeriodRange
from app.reports.models import ReportTemplate
from app.reports.runner import ReportRunnerService
from app.users.models import User


def _row(month: int, debit, credit):
    return SimpleNamespace(month=month, debit_total=debit, credit_total=credit)


def _advanced_row(period_key: int, amount):
    return SimpleNamespace(period_key=period_key, amount=amount)


def _definition() -> dict:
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


def test_runner_resolves_bound_group_manual_formula(db_session: Session, monkeypatch):
    db_session.add(Permission(key="report_builder.view", description="view"))
    db_session.add(
        ReportTemplate(
            key="rt1",
            name="RT",
            scope="global",
            tenant_id=None,
            required_permission="report_builder.view",
            definition=_definition(),
            version=1,
            is_active=True,
        )
    )
    db_session.flush()

    conn = MagicMock()
    conn.execute.return_value.fetchall.return_value = [_row(1, 0, 100), _row(2, 0, 200)]

    @contextmanager
    def fake_conn(db, tid):
        yield conn

    monkeypatch.setattr(runner_module, "get_sqlserver_conn", fake_conn)

    actor = User(id=uuid4(), is_internal_admin=True, tenant_id=None)
    out = ReportRunnerService(db_session).run(
        "rt1", PeriodRange(2026, 1, 2026, 2), actor, uuid4()
    )

    rows = {r.key: r for r in out.rows}
    assert rows["r1"].cells == {202601: Decimal("100"), 202602: Decimal("200")}
    assert rows["g1"].cells == {}
    assert rows["m1"].cells == {}
    assert rows["f1"].formula == "=A2+A3"


def test_runner_resolves_advanced_bound_row(db_session: Session, monkeypatch):
    definition = _definition()
    definition["grid"]["rows"][1]["binding"] = {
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
    db_session.add(Permission(key="report_builder.view", description="view"))
    db_session.add(
        ReportTemplate(
            key="rtadv",
            name="RT Advanced",
            scope="global",
            tenant_id=None,
            required_permission="report_builder.view",
            definition=definition,
            version=1,
            is_active=True,
        )
    )
    db_session.flush()

    conn = MagicMock()
    conn.execute.return_value.fetchall.return_value = [
        _advanced_row(202601, 100),
        _advanced_row(202602, 200),
    ]

    @contextmanager
    def fake_conn(db, tid):
        yield conn

    monkeypatch.setattr(runner_module, "get_sqlserver_conn", fake_conn)

    actor = User(id=uuid4(), is_internal_admin=True, tenant_id=None)
    out = ReportRunnerService(db_session).run(
        "rtadv", PeriodRange(2026, 1, 2026, 2), actor, uuid4()
    )

    rows = {r.key: r for r in out.rows}
    assert rows["r1"].cells == {202601: Decimal("100"), 202602: Decimal("200")}
    sql = conn.execute.call_args.args[0]
    params = conn.execute.call_args.args[1:]
    assert "SUM(CreditAmount)" in sql
    assert "AccountNumber LIKE ?" in sql
    assert params[-1] == "511%"


def test_runner_rejects_unknown_report(db_session: Session):
    actor = User(id=uuid4(), is_internal_admin=True, tenant_id=None)
    with pytest.raises(Exception):
        ReportRunnerService(db_session).run(
            "nope", PeriodRange(2026, 1, 2026, 2), actor, uuid4()
        )


def _nobound_definition() -> dict:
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
                {"kind": "manual", "key": "m1", "label": "Manual"},
                {"kind": "formula", "key": "f1", "label": "Net", "formula": "=A2"},
            ],
        },
    }


def test_runner_merges_saved_manual_cells(db_session: Session):
    tenant = uuid4()
    user_id = uuid4()
    db_session.execute(text("SELECT set_config('app.tenant_id', '', true)"))
    db_session.execute(
        text("INSERT INTO tenants (id, name, slug) VALUES (:id, 'T', 'grid-merge')"),
        {"id": tenant},
    )
    db_session.add(Permission(key="report_builder.view", description="view"))
    db_session.add(
        ReportTemplate(
            key="rtm",
            name="RTM",
            scope="global",
            tenant_id=None,
            required_permission="report_builder.view",
            definition=_nobound_definition(),
            version=1,
            is_active=True,
        )
    )
    db_session.flush()

    # Set tenant context, insert the owning user + a manual cell (value 150) + a formula cell.
    db_session.execute(text("SELECT set_config('app.tenant_id', :t, true)"), {"t": str(tenant)})
    db_session.execute(
        text(
            "INSERT INTO users (id, tenant_id, email, full_name, password_hash)"
            " VALUES (:id, :t, 'm@example.com', 'U', 'hash')"
        ),
        {"id": user_id, "t": tenant},
    )
    db_session.execute(
        text(
            "INSERT INTO report_grid_cells"
            " (tenant_id, report_key, row_key, year, month, value, formula, created_by)"
            " VALUES (:t, 'rtm', 'm1', 2026, 1, 150, NULL, :u),"
            "        (:t, 'rtm', 'm1', 2026, 2, 0, '=A1*2', :u)"
        ),
        {"t": tenant, "u": user_id},
    )
    db_session.flush()

    actor = User(id=user_id, is_internal_admin=True, tenant_id=None)
    out = ReportRunnerService(db_session).run("rtm", PeriodRange(2026, 1, 2026, 2), actor, tenant)
    rows = {r.key: r for r in out.rows}
    assert rows["m1"].cells == {202601: Decimal("150"), 202602: Decimal("0")}
    assert rows["m1"].cell_formulas == {202602: "=A1*2"}
    assert rows["f1"].formula == "=A2"
