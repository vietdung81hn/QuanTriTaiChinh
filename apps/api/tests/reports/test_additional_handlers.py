from __future__ import annotations

from decimal import Decimal
from contextlib import contextmanager
from unittest.mock import MagicMock
from uuid import uuid4

import app.reports.handlers  # noqa: F401
from app.cashflow.datasets import get_cashflow_by_month
from app.cashflow.schemas import CashflowFilter
from app.forecast.datasets import get_actuals_by_list_item_ids
from app.rbac.models import Permission
from app.reports import runner as runner_module
from app.reports.handlers.params import PeriodRange
from app.reports.handlers.registry import get_handler, list_specs
from app.reports.models import ReportTemplate
from app.reports.runner import ReportRunnerService
from app.users.models import User


def _cursor_conn(rows):
    cursor = MagicMock()
    cursor.fetchall.return_value = rows
    conn = MagicMock()
    conn.cursor.return_value = cursor
    return conn


def test_additional_phase5_handlers_registered():
    keys = {spec.key for spec in list_specs()}
    assert "forecast.list_item_actuals" in keys
    assert "cashflow.monthly_summary" in keys


def test_forecast_list_item_handler_matches_source_dataset():
    list_item_id = "item-1"
    rows = [
        (list_item_id, 202601, Decimal("100")),
        (list_item_id, 202602, Decimal("250")),
    ]
    period_range = PeriodRange(2026, 1, 2026, 2)

    source = get_actuals_by_list_item_ids(
        _cursor_conn(rows),
        period_range.start_year,
        period_range.start_month,
        period_range.end_year,
        period_range.end_month,
        [list_item_id],
    )[list_item_id]
    spec = get_handler("forecast.list_item_actuals")
    assert spec is not None
    handled = spec.fn(
        _cursor_conn(rows),
        {"list_item_id": list_item_id, "sign": "1"},
        period_range,
    )

    assert handled == source


def test_forecast_list_item_handler_applies_negative_sign():
    spec = get_handler("forecast.list_item_actuals")
    assert spec is not None

    handled = spec.fn(
        _cursor_conn([("item-1", 202601, Decimal("100"))]),
        {"list_item_id": "item-1", "sign": "-1"},
        PeriodRange(2026, 1, 2026, 1),
    )

    assert handled == {202601: Decimal("-100")}


def test_cashflow_monthly_summary_handler_matches_source_dataset_net():
    rows = [
        (1, Decimal("1000"), Decimal("300")),
        (2, Decimal("2000"), Decimal("2500")),
    ]
    period_range = PeriodRange(2026, 1, 2026, 2)

    source_points = get_cashflow_by_month(
        _cursor_conn(rows),
        CashflowFilter(type="all", year=2026),
    )
    source = {
        point.year * 100 + point.month: point.net_cashflow
        for point in source_points
        if period_range.contains(point.year, point.month)
    }
    spec = get_handler("cashflow.monthly_summary")
    assert spec is not None
    handled = spec.fn(
        _cursor_conn(rows),
        {"metric": "net"},
        period_range,
    )

    assert handled == source


def test_cashflow_monthly_summary_handler_supports_inflow_outflow_metrics():
    rows = [(1, Decimal("1000"), Decimal("300"))]
    spec = get_handler("cashflow.monthly_summary")
    assert spec is not None

    inflow = spec.fn(_cursor_conn(rows), {"metric": "inflow"}, PeriodRange(2026, 1, 2026, 1))
    outflow = spec.fn(_cursor_conn(rows), {"metric": "outflow"}, PeriodRange(2026, 1, 2026, 1))

    assert inflow == {202601: Decimal("1000")}
    assert outflow == {202601: Decimal("300")}


def test_run_list_item_template_matches_forecast_source(db_session, monkeypatch):
    list_item_id = "item-1"
    rows = [(list_item_id, 202601, Decimal("100"))]
    source = get_actuals_by_list_item_ids(
        _cursor_conn(rows), 2026, 1, 2026, 1, [list_item_id]
    )[list_item_id]
    db_session.add(Permission(key="report_builder.view", description="view"))
    db_session.add(
        ReportTemplate(
            key="rt_listitem",
            name="List Item Template",
            scope="global",
            tenant_id=None,
            required_permission="report_builder.view",
            definition={
                "report_type": "plan_table",
                "datasets": [],
                "filters": [],
                "visuals": [],
                "layout": {},
                "grid": {
                    "rows": [
                        {
                            "kind": "bound",
                            "key": "li1",
                            "label": "List item",
                            "binding": {
                                "handler_key": "forecast.list_item_actuals",
                                "mode": "basic",
                                "params": {"list_item_id": list_item_id},
                            },
                        }
                    ]
                },
            },
            version=1,
            is_active=True,
        )
    )
    db_session.flush()

    @contextmanager
    def fake_conn(db, tid):
        yield _cursor_conn(rows)

    monkeypatch.setattr(runner_module, "get_sqlserver_conn", fake_conn)
    actor = User(id=uuid4(), is_internal_admin=True, tenant_id=None)
    out = ReportRunnerService(db_session).run("rt_listitem", PeriodRange(2026, 1, 2026, 1), actor, uuid4())

    assert out.rows[0].cells == source


def test_run_cashflow_template_matches_cashflow_source(db_session, monkeypatch):
    rows = [(1, Decimal("1000"), Decimal("300"))]
    source_points = get_cashflow_by_month(_cursor_conn(rows), CashflowFilter(type="all", year=2026))
    source = {
        point.year * 100 + point.month: point.net_cashflow
        for point in source_points
        if point.month == 1
    }
    db_session.add(Permission(key="report_builder.view", description="view"))
    db_session.add(
        ReportTemplate(
            key="rt_cashflow",
            name="Cashflow Template",
            scope="global",
            tenant_id=None,
            required_permission="report_builder.view",
            definition={
                "report_type": "plan_table",
                "datasets": [],
                "filters": [],
                "visuals": [],
                "layout": {},
                "grid": {
                    "rows": [
                        {
                            "kind": "bound",
                            "key": "cf1",
                            "label": "Net cashflow",
                            "binding": {
                                "handler_key": "cashflow.monthly_summary",
                                "mode": "basic",
                                "params": {"metric": "net"},
                            },
                        }
                    ]
                },
            },
            version=1,
            is_active=True,
        )
    )
    db_session.flush()

    @contextmanager
    def fake_conn(db, tid):
        yield _cursor_conn(rows)

    monkeypatch.setattr(runner_module, "get_sqlserver_conn", fake_conn)
    actor = User(id=uuid4(), is_internal_admin=True, tenant_id=None)
    out = ReportRunnerService(db_session).run("rt_cashflow", PeriodRange(2026, 1, 2026, 1), actor, uuid4())

    assert out.rows[0].cells == source
