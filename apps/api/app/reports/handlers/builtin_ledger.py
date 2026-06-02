from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import Any

from app.core.errors import AppError
from app.financial.compute import fetch_actuals
from app.reports.handlers.compiler import compile as compile_advanced
from app.reports.handlers.params import (
    AggregateFunc,
    FilterDimension,
    MeasureSpec,
    ParamSpec,
    ParamType,
    PeriodRange,
)
from app.reports.handlers.registry import register

_SIDE_VALUES = ("debit", "credit", "net")
_SIGN_VALUES = ("1", "-1")


@register(
    key="ledger.account_movement",
    name="Phát sinh theo tài khoản (Sổ Cái)",
    required_permission="report_builder.view",
    advanced_fn=lambda conn, spec, conditions, period_range: ledger_account_movement_advanced(
        conn, spec, conditions, period_range
    ),
    param_specs=[
        ParamSpec("account_code", "Mã tài khoản", ParamType.ACCOUNT_PATTERN, required=True),
        ParamSpec(
            "side", "Phát sinh", ParamType.ENUM, required=True,
            enum_values=_SIDE_VALUES, default="credit",
        ),
        ParamSpec("sign", "Dấu", ParamType.ENUM, enum_values=_SIGN_VALUES, default="1"),
        ParamSpec("expense_item_id", "Khoản mục chi phí", ParamType.OBJECT_REF),
        ParamSpec("include_children", "Gồm tài khoản con", ParamType.BOOL, default=False),
    ],
    dimensions=[
        FilterDimension("account_number", "Số tài khoản", "AccountNumber", ParamType.ACCOUNT_PATTERN, like_allowed=True),
        FilterDimension("expense_item", "Khoản mục chi phí", "ExpenseItemID", ParamType.OBJECT_REF),
        FilterDimension("account_object", "Đối tượng", "AccountObjectID", ParamType.OBJECT_REF),
        FilterDimension("ref_date", "Ngày hạch toán", "RefDate", ParamType.STRING),
    ],
    aggregates=[AggregateFunc.SUM, AggregateFunc.COUNT],
    measures=[
        MeasureSpec("debit", "Phát sinh Nợ", "DebitAmount"),
        MeasureSpec("credit", "Phát sinh Có", "CreditAmount"),
        MeasureSpec("net", "Thuần Nợ-Có", "(DebitAmount - CreditAmount)"),
    ],
)
def ledger_account_movement(
    conn: Any, params: dict[str, Any], period_range: PeriodRange
) -> dict[int, Decimal]:
    """Sum GeneralLedger movement for an account, keyed by period (YYYYMM).

    Delegates to the unchanged ``financial.compute.fetch_actuals`` (per-year),
    looping over the years spanned by the period range.
    """
    account_config = [
        {
            "account_code": params.get("account_code", ""),
            "side": params.get("side", "credit"),
            "sign": int(params.get("sign", 1)),
            "expense_item_id": params.get("expense_item_id") or None,
            "include_children": bool(params.get("include_children", False)),
        }
    ]
    result: dict[int, Decimal] = {}
    for year in period_range.years():
        monthly = fetch_actuals(conn, account_config, year)
        for month, amount in monthly.items():
            if period_range.contains(year, month):
                result[year * 100 + month] = amount
    return result


def ledger_account_movement_advanced(
    conn: Any, spec: Any, conditions: dict[str, Any], period_range: PeriodRange
) -> dict[int, Decimal]:
    """Run an advanced, compiler-validated GeneralLedger aggregate."""
    if conn is None:
        return {}

    compiled = compile_advanced(spec, conditions)
    start_date = date(period_range.start_year, period_range.start_month, 1)
    end_date = _first_day_after(period_range.end_year, period_range.end_month)
    sql = (
        "SELECT YEAR(RefDate) * 100 + MONTH(RefDate) AS period_key, "
        f"{compiled.measure_sql} AS amount "
        "FROM GeneralLedger "
        "WHERE RefDate >= ? AND RefDate < ? "
        f"AND ({compiled.where_sql}) "
        "GROUP BY YEAR(RefDate), MONTH(RefDate)"
    )
    params = [start_date, end_date, *compiled.params]

    try:
        rows = conn.execute(sql, *params).fetchall()
    except Exception as exc:
        raise AppError(
            "Advanced ledger query failed",
            status_code=502,
            code="report_handler_query_failed",
        ) from exc

    out: dict[int, Decimal] = {}
    for row in rows:
        period_key = int(row.period_key)
        y, m = divmod(period_key, 100)
        if period_range.contains(y, m):
            out[period_key] = Decimal(str(row.amount or 0))
    return out


def _first_day_after(year: int, month: int) -> date:
    if month == 12:
        return date(year + 1, 1, 1)
    return date(year, month + 1, 1)
