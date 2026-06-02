from __future__ import annotations

from decimal import Decimal
from typing import Any

from app.forecast.datasets import get_actuals_by_list_item_ids
from app.reports.handlers.params import ParamSpec, ParamType, PeriodRange
from app.reports.handlers.registry import register


@register(
    key="forecast.list_item_actuals",
    name="Thực tế theo khoản mục dự báo",
    required_permission="report_builder.view",
    param_specs=[
        ParamSpec("list_item_id", "Khoản mục", ParamType.OBJECT_REF, required=True),
        ParamSpec("sign", "Dấu", ParamType.ENUM, enum_values=("1", "-1"), default="1"),
    ],
)
def forecast_list_item_actuals(
    conn: Any, params: dict[str, Any], period_range: PeriodRange
) -> dict[int, Decimal]:
    list_item_id = str(params.get("list_item_id") or "").strip()
    if not list_item_id:
        return {}

    values = get_actuals_by_list_item_ids(
        conn,
        period_range.start_year,
        period_range.start_month,
        period_range.end_year,
        period_range.end_month,
        [list_item_id],
    ).get(list_item_id, {})
    sign = Decimal(str(params.get("sign", 1)))
    return {period: amount * sign for period, amount in values.items()}
