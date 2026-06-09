"""Financial ratios report ("7. Chỉ tiêu và Tỷ số tài chính").

Computes 30 indicators/ratios from the Balance Sheet (B01a-DNN) and Income
Statement (B02-DNN), identified by their standard Vietnamese statement codes
(Mã số). One period (a month or a full year) is computed per call; the frontend
loads each column progressively.
"""

from __future__ import annotations

import calendar
from datetime import date
from decimal import Decimal, DivisionByZero, InvalidOperation
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from app.financial_statements.schemas import FinancialStatementReport

# Par value used to derive share count from owner capital (Excel hardcodes 10,000đ).
PAR_VALUE = Decimal("10000")


def period_range(year: int, period_key: str) -> tuple[date, date, int]:
    """Resolve a ratio period key to (from_date, to_date, day_count).

    Day count matches the Excel sheet: monthly columns use 30, annual uses 365.
    Returns None-free tuple; raises ValueError on an invalid period key.
    """
    if period_key == "annual":
        return date(year, 1, 1), date(year, 12, 31), 365
    if len(period_key) == 3 and period_key[0] == "m" and period_key[1:].isdigit():
        month = int(period_key[1:])
        if 1 <= month <= 12:
            last_day = calendar.monthrange(year, month)[1]
            return date(year, month, 1), date(year, month, last_day), 30
    raise ValueError(f"Invalid period key: {period_key}")

# Ratio catalog — order matters (display order). `manual` rows are user-entered.
# Each entry: id, group (I–V), label, unit, benchmark (verbatim from Excel).
RATIO_DEFS: list[dict] = [
    # I. Khả năng thanh toán ngắn hạn / thanh khoản
    {"id": "current_ratio", "group": "I. Khả năng thanh toán ngắn hạn (Liquidity)", "label": "Tỷ số thanh toán hiện hành (Current Ratio)", "unit": "Lần", "benchmark": "> 1", "manual": False},
    {"id": "quick_ratio", "group": "I. Khả năng thanh toán ngắn hạn (Liquidity)", "label": "Tỷ số thanh toán nhanh (Quick Ratio)", "unit": "Lần", "benchmark": "Ngành/Mục tiêu KH", "manual": False},
    {"id": "cash_ratio", "group": "I. Khả năng thanh toán ngắn hạn (Liquidity)", "label": "Tỷ số thanh toán tức thời (Cash Ratio)", "unit": "Lần", "benchmark": "Ngành/Mục tiêu KH", "manual": False},
    {"id": "tie", "group": "I. Khả năng thanh toán ngắn hạn (Liquidity)", "label": "Tỷ số khả năng thanh toán lãi vay (TIE)", "unit": "Lần", "benchmark": "Ngành/Mục tiêu KH", "manual": False},
    # II. Đòn bẩy tài chính
    {"id": "dar", "group": "II. Khả năng thanh toán dài hạn / Đòn bẩy tài chính", "label": "Hệ số nợ, DAR (Debt to Asset Ratio)", "unit": "%", "benchmark": "<= 75% (DNNN)", "manual": False},
    {"id": "der", "group": "II. Khả năng thanh toán dài hạn / Đòn bẩy tài chính", "label": "Hệ số nợ/vốn CSH, DER (Debt to Equity Ratio)", "unit": "Lần", "benchmark": "<= 3 lần", "manual": False},
    # III. Hiệu quả/hiệu suất quản lý sử dụng tài sản
    {"id": "inventory_turnover", "group": "III. Hiệu suất quản lý sử dụng tài sản", "label": "Vòng quay hàng tồn kho", "unit": "Vòng", "benchmark": "3.7", "manual": False},
    {"id": "days_inventory", "group": "III. Hiệu suất quản lý sử dụng tài sản", "label": "Số ngày lưu kho bình quân", "unit": "Ngày", "benchmark": "<= 100", "manual": False},
    {"id": "receivable_turnover", "group": "III. Hiệu suất quản lý sử dụng tài sản", "label": "Vòng quay các khoản phải thu", "unit": "Vòng", "benchmark": ">= 12", "manual": False},
    {"id": "days_sales", "group": "III. Hiệu suất quản lý sử dụng tài sản", "label": "Kỳ thu tiền bình quân", "unit": "Ngày", "benchmark": "<= 30 ngày", "manual": False},
    {"id": "payable_turnover", "group": "III. Hiệu suất quản lý sử dụng tài sản", "label": "Vòng quay các khoản phải trả", "unit": "Vòng", "benchmark": ">= 16", "manual": False},
    {"id": "days_payable", "group": "III. Hiệu suất quản lý sử dụng tài sản", "label": "Kỳ trả tiền bình quân", "unit": "Ngày", "benchmark": ">= 24", "manual": False},
    {"id": "fixed_asset_turnover", "group": "III. Hiệu suất quản lý sử dụng tài sản", "label": "Vòng quay tài sản cố định", "unit": "Vòng", "benchmark": "Ngành/Mục tiêu KH", "manual": False},
    {"id": "asset_turnover", "group": "III. Hiệu suất quản lý sử dụng tài sản", "label": "Vòng quay tổng tài sản (AT)", "unit": "Vòng", "benchmark": "Ngành/Mục tiêu KH", "manual": False},
    {"id": "business_cycle", "group": "III. Hiệu suất quản lý sử dụng tài sản", "label": "Chu kỳ kinh doanh (Business Cycle)", "unit": "Ngày", "benchmark": "<= 130", "manual": False},
    {"id": "wc_turnover", "group": "III. Hiệu suất quản lý sử dụng tài sản", "label": "Vòng quay Vốn lưu động", "unit": "Vòng", "benchmark": ">= 2,8", "manual": False},
    {"id": "cash_cycle", "group": "III. Hiệu suất quản lý sử dụng tài sản", "label": "Chu kỳ tiền mặt (Cash Conversion Cycle)", "unit": "Ngày", "benchmark": "130-24", "manual": False},
    # IV. Khả năng sinh lời
    {"id": "gos", "group": "IV. Khả năng sinh lời (Profitability)", "label": "Lợi nhuận biên gộp, GOS (Gross Profit on Sales)", "unit": "%", "benchmark": "Ngành/Mục tiêu KH", "manual": False},
    {"id": "ros", "group": "IV. Khả năng sinh lời (Profitability)", "label": "Lợi nhuận biên, ROS (Return on Sales)", "unit": "%", "benchmark": "Ngành/Mục tiêu KH", "manual": False},
    {"id": "bep", "group": "IV. Khả năng sinh lời (Profitability)", "label": "Tỷ số sinh lời cơ sở, BEP", "unit": "%", "benchmark": ">= Chi phí nợ vay", "manual": False},
    {"id": "roa", "group": "IV. Khả năng sinh lời (Profitability)", "label": "Tỷ số thu hồi tài sản (ROA)", "unit": "%", "benchmark": "Mục tiêu kế hoạch", "manual": False},
    {"id": "roaa", "group": "IV. Khả năng sinh lời (Profitability)", "label": "Tỷ số thu hồi tài sản bình quân (ROAA)", "unit": "%", "benchmark": "Mục tiêu kế hoạch", "manual": False},
    {"id": "roe", "group": "IV. Khả năng sinh lời (Profitability)", "label": "Tỷ số thu hồi vốn CSH (ROE)", "unit": "%", "benchmark": ">= 12%", "manual": False},
    {"id": "roae", "group": "IV. Khả năng sinh lời (Profitability)", "label": "Tỷ số thu hồi vốn CSH bình quân (ROAE)", "unit": "%", "benchmark": "Mục tiêu kế hoạch", "manual": False},
    # V. Tỷ số giá thị trường
    {"id": "price", "group": "V. Tỷ số giá thị trường (Market Ratio)", "label": "Giá thị trường, P", "unit": "Đồng", "benchmark": "", "manual": True},
    {"id": "shares", "group": "V. Tỷ số giá thị trường (Market Ratio)", "label": "Số lượng cổ phiếu", "unit": "triệu CP", "benchmark": "", "manual": False},
    {"id": "eps", "group": "V. Tỷ số giá thị trường (Market Ratio)", "label": "Lãi cơ bản trên mỗi cổ phiếu (EPS)", "unit": "Đồng", "benchmark": "Mục tiêu kế hoạch", "manual": False},
    {"id": "pe", "group": "V. Tỷ số giá thị trường (Market Ratio)", "label": "Giá thị trường/EPS (P/E)", "unit": "Lần", "benchmark": "Ngành/Mục tiêu KH", "manual": False},
    {"id": "book_value", "group": "V. Tỷ số giá thị trường (Market Ratio)", "label": "Giá trị sổ sách (Book Value)", "unit": "Đồng", "benchmark": "Mục tiêu kế hoạch", "manual": False},
    {"id": "mb", "group": "V. Tỷ số giá thị trường (Market Ratio)", "label": "Giá thị trường/Giá trị sổ sách (M/B)", "unit": "Lần", "benchmark": "Ngành/Mục tiêu KH", "manual": False},
]

MANUAL_METRICS = [d["id"] for d in RATIO_DEFS if d["manual"]]


def _code_map(report: FinancialStatementReport, value_key: str) -> dict[str, Decimal]:
    """Flatten statement rows into {code -> numeric value} for the given column."""
    result: dict[str, Decimal] = {}
    for row in report.rows:
        if not row.code:
            continue
        raw = row.values.get(value_key)
        if raw is None:
            continue
        try:
            result[row.code] = Decimal(str(raw))
        except (InvalidOperation, ValueError):
            continue
    return result


def _div(numerator: Decimal | None, denominator: Decimal | None) -> Decimal | None:
    """Safe division: returns None on missing data or zero denominator."""
    if numerator is None or denominator is None:
        return None
    try:
        if denominator == 0:
            return None
        return numerator / denominator
    except (DivisionByZero, InvalidOperation):
        return None


def compute_period(
    b01a: FinancialStatementReport,
    b02: FinancialStatementReport,
    days: int,
    manual: dict[str, Decimal] | None = None,
) -> dict[str, Decimal | None]:
    """Compute all 30 ratios for one period.

    `b01a` provides ending/beginning balances, `b02` the period's flows. `days`
    is the day-count for the period (month -> 30, year -> 365, matching Excel).
    `manual` carries user-entered inputs (e.g. market price).
    """
    manual = manual or {}
    end = _code_map(b01a, "ending_amount")
    beg = _code_map(b01a, "beginning_amount")
    inc = _code_map(b02, "current_year")
    z = Decimal("0")

    def bs(code: str) -> Decimal:
        return end.get(code, z)

    def avg(code: str) -> Decimal:
        return (beg.get(code, z) + end.get(code, z)) / 2

    def is_(code: str) -> Decimal:
        return inc.get(code, z)

    d = Decimal(days)
    r: dict[str, Decimal | None] = {}

    # I. Liquidity
    r["current_ratio"] = _div(bs("100"), bs("310"))
    r["quick_ratio"] = _div(bs("100") - bs("140"), bs("310"))
    r["cash_ratio"] = _div(bs("110") + bs("120"), bs("310"))
    r["tie"] = _div(is_("50") + is_("23"), is_("23"))

    # II. Leverage
    r["dar"] = _div(bs("300"), bs("440"))
    r["der"] = _div(bs("300"), bs("400"))

    # III. Asset utilization
    r["inventory_turnover"] = _div(is_("11"), avg("140"))
    r["days_inventory"] = _div(d, r["inventory_turnover"])
    r["receivable_turnover"] = _div(is_("10"), avg("130"))
    r["days_sales"] = _div(d, r["receivable_turnover"])
    r["payable_turnover"] = _div(is_("11"), avg("311"))
    r["days_payable"] = _div(d, r["payable_turnover"])
    r["fixed_asset_turnover"] = _div(is_("10"), bs("220"))
    r["asset_turnover"] = _div(is_("10"), bs("270"))
    r["business_cycle"] = (
        (r["days_inventory"] + r["days_sales"])
        if r["days_inventory"] is not None and r["days_sales"] is not None
        else None
    )
    r["wc_turnover"] = _div(Decimal("365"), r["business_cycle"])
    r["cash_cycle"] = (
        (r["business_cycle"] - r["days_payable"])
        if r["business_cycle"] is not None and r["days_payable"] is not None
        else None
    )

    # IV. Profitability
    r["gos"] = _div(is_("20"), is_("10"))
    r["ros"] = _div(is_("60"), is_("10") + is_("21") + is_("31"))
    r["bep"] = _div(is_("50") + is_("23"), bs("270"))
    r["roa"] = _div(is_("60"), bs("270"))
    r["roaa"] = _div(is_("60"), avg("270"))
    r["roe"] = _div(is_("60"), bs("400"))
    r["roae"] = _div(is_("60"), avg("400"))

    # V. Market ratios
    price = manual.get("price")
    r["price"] = price
    shares = _div(bs("411a"), PAR_VALUE)
    r["shares"] = shares
    r["eps"] = _div(is_("60"), shares)
    r["pe"] = _div(price, r["eps"])
    r["book_value"] = _div(bs("400"), shares)
    r["mb"] = _div(price, r["book_value"])

    return r
