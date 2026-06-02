from __future__ import annotations

from decimal import Decimal
from typing import Any

from app.cashflow.datasets import get_cashflow_by_month
from app.cashflow.schemas import CashflowFilter
from app.reports.handlers.params import ParamSpec, ParamType, PeriodRange
from app.reports.handlers.registry import register

_METRICS = ("inflow", "outflow", "net")


@register(
    key="cashflow.monthly_summary",
    name="Dòng tiền theo tháng",
    required_permission="report_builder.view",
    param_specs=[
        ParamSpec("metric", "Chỉ tiêu", ParamType.ENUM, enum_values=_METRICS, default="net"),
        ParamSpec("category_id", "Danh mục", ParamType.INT),
        ParamSpec("fund_id", "Quỹ", ParamType.STRING),
        ParamSpec("group", "Nhóm", ParamType.STRING),
    ],
)
def cashflow_monthly_summary(
    conn: Any, params: dict[str, Any], period_range: PeriodRange
) -> dict[int, Decimal]:
    metric = params.get("metric") or "net"
    if metric not in _METRICS:
        return {}

    result: dict[int, Decimal] = {}
    for year in period_range.years():
        filters = CashflowFilter(
            type="all",
            year=year,
            category_id=_optional_int(params.get("category_id")),
            fund_id=_optional_str(params.get("fund_id")),
            group=_optional_str(params.get("group")),
        )
        for point in get_cashflow_by_month(conn, filters):
            if not period_range.contains(point.year, point.month):
                continue
            period_key = point.year * 100 + point.month
            if metric == "inflow":
                result[period_key] = point.inflow
            elif metric == "outflow":
                result[period_key] = point.outflow
            else:
                result[period_key] = point.net_cashflow
    return result


def _optional_str(value: Any) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def _optional_int(value: Any) -> int | None:
    text = _optional_str(value)
    return int(text) if text is not None else None
