"""Condensed Balance Sheet by proportion ("4. CĐKT rút gọn — theo tỷ trọng").

Reshapes the full Balance Sheet (B01a-DNN) into ~31 condensed lines, identified
by their standard Vietnamese statement codes (Mã số), and expresses each line as
a share of a column total: asset lines over Total Assets (270), liability/equity
lines over Total Resources (440). One period (a month or a full year) is computed
per call; the frontend loads each column progressively, mirroring the ratios tab.

Aggregates (section totals, subtotals, grand totals) are REBUILT from their
components exactly like the Excel sheet — the source statement omits the
grand-total rows (270, 440) for some tenants, so they cannot be pulled directly.
"""

from __future__ import annotations

from decimal import Decimal, InvalidOperation
from typing import TYPE_CHECKING

from app.financial_statements.ratios import _div

if TYPE_CHECKING:
    from app.financial_statements.schemas import FinancialStatementReport

# Condensed line catalog — order matters (display order). Each entry:
#   id, label, code (Mã số shown; None for derived/rebuilt buckets), level (indent),
#   kind (section/subtotal/detail/total), section ("asset" | "source").
# Amounts are computed in compute_period() (Excel-faithful), not pulled per `code`.
CONDENSED_DEFS: list[dict] = [
    {"id": "100", "label": "A. TÀI SẢN NGẮN HẠN", "code": "100", "level": 0, "kind": "section", "section": "asset"},
    {"id": "110", "label": "I. Tiền và các khoản tương đương tiền", "code": "110", "level": 1, "kind": "detail", "section": "asset"},
    {"id": "120", "label": "II. Đầu tư tài chính ngắn hạn", "code": "120", "level": 1, "kind": "detail", "section": "asset"},
    {"id": "130", "label": "III. Các khoản phải thu ngắn hạn", "code": "130", "level": 1, "kind": "detail", "section": "asset"},
    {"id": "140", "label": "IV. Hàng tồn kho", "code": "140", "level": 1, "kind": "detail", "section": "asset"},
    {"id": "150", "label": "V. Tài sản ngắn hạn khác", "code": "150", "level": 1, "kind": "detail", "section": "asset"},
    {"id": "200", "label": "B. TÀI SẢN DÀI HẠN", "code": "200", "level": 0, "kind": "section", "section": "asset"},
    {"id": "210", "label": "I. Các khoản phải thu dài hạn", "code": "210", "level": 1, "kind": "detail", "section": "asset"},
    {"id": "220", "label": "II. Tài sản cố định", "code": "220", "level": 1, "kind": "detail", "section": "asset"},
    {"id": "230", "label": "III. Bất động sản đầu tư", "code": "230", "level": 1, "kind": "detail", "section": "asset"},
    {"id": "240", "label": "IV. Tài sản dở dang dài hạn", "code": "240", "level": 1, "kind": "detail", "section": "asset"},
    {"id": "250", "label": "V. Đầu tư tài chính dài hạn", "code": "250", "level": 1, "kind": "detail", "section": "asset"},
    {"id": "260", "label": "VI. Tài sản dài hạn khác", "code": "260", "level": 1, "kind": "detail", "section": "asset"},
    {"id": "270", "label": "Tổng cộng tài sản (270 = 100 + 200)", "code": "270", "level": 0, "kind": "total", "section": "asset"},
    {"id": "300", "label": "C. NỢ PHẢI TRẢ", "code": "300", "level": 0, "kind": "section", "section": "source"},
    {"id": "310", "label": "I. Nợ ngắn hạn", "code": "310", "level": 1, "kind": "subtotal", "section": "source"},
    {"id": "311", "label": "1. Phải trả người bán ngắn hạn", "code": "311", "level": 2, "kind": "detail", "section": "source"},
    {"id": "31x", "label": "2. Nợ định kỳ", "code": None, "level": 2, "kind": "detail", "section": "source"},
    {"id": "320", "label": "3. Vay và nợ thuê tài chính ngắn hạn", "code": "320", "level": 2, "kind": "detail", "section": "source"},
    {"id": "330", "label": "II. Nợ dài hạn", "code": "330", "level": 1, "kind": "subtotal", "section": "source"},
    {"id": "331", "label": "1. Phải trả người bán dài hạn", "code": "331", "level": 2, "kind": "detail", "section": "source"},
    {"id": "33x", "label": "2. Nợ định kỳ", "code": None, "level": 2, "kind": "detail", "section": "source"},
    {"id": "338", "label": "3. Vay và nợ thuê tài chính dài hạn", "code": "338", "level": 2, "kind": "detail", "section": "source"},
    {"id": "400", "label": "D. VỐN CHỦ SỞ HỮU", "code": "400", "level": 0, "kind": "section", "section": "source"},
    {"id": "410", "label": "I. Vốn chủ sở hữu", "code": "410", "level": 1, "kind": "subtotal", "section": "source"},
    {"id": "411", "label": "1. Vốn góp của chủ sở hữu", "code": "411", "level": 2, "kind": "detail", "section": "source"},
    {"id": "412", "label": "2. Thặng dư vốn cổ phần", "code": "412", "level": 2, "kind": "detail", "section": "source"},
    {"id": "415", "label": "3. Cổ phiếu quỹ (*)", "code": "415", "level": 2, "kind": "detail", "section": "source"},
    {"id": "41x", "label": "4. Lợi nhuận giữ lại", "code": None, "level": 2, "kind": "detail", "section": "source"},
    {"id": "430", "label": "II. Nguồn kinh phí và quỹ khác", "code": "430", "level": 1, "kind": "detail", "section": "source"},
    {"id": "440", "label": "Tổng cộng nguồn vốn (440 = 300 + 400)", "code": "440", "level": 0, "kind": "total", "section": "source"},
]


def _code_map(report: FinancialStatementReport) -> dict[str, Decimal]:
    """Flatten B01a statement rows into {code -> ending balance}."""
    result: dict[str, Decimal] = {}
    for row in report.rows:
        if not row.code:
            continue
        raw = row.values.get("ending_amount")
        if raw is None:
            continue
        try:
            result[row.code] = Decimal(str(raw))
        except (InvalidOperation, ValueError):
            continue
    return result


def compute_period(b01a: FinancialStatementReport) -> dict[str, dict[str, Decimal | None]]:
    """Compute each condensed line's amount and proportion for one period.

    Returns {line_id -> {"amount": Decimal, "pct": Decimal | None}}. Aggregates are
    rebuilt from components (matching the Excel formulas), since the source omits the
    grand-total rows. `pct` is the line's share of its section total (Total Assets /
    Total Resources); a zero or missing denominator yields None (no #DIV/0!).
    """
    codes = _code_map(b01a)
    z = Decimal("0")

    def c(code: str) -> Decimal:
        return codes.get(code, z)

    def agg(code: str, *parts: Decimal) -> Decimal:
        """Prefer the source's own aggregate; fall back to summing components.

        On a fully-detailed statement this returns the official total (identical to
        the Excel rebuild). When the source omits the breakdown — as some tenants do
        for liabilities / grand totals — it rebuilds from whatever components exist.
        """
        value = c(code)
        return value if value != 0 else sum(parts, z)

    a: dict[str, Decimal] = {}
    # Assets — A.TSNH from its children; B.TSDH pulled; grand total = A + B.
    for code in ("110", "120", "130", "140", "150", "210", "220", "230", "240", "250", "260", "200"):
        a[code] = c(code)
    a["100"] = agg("100", a["110"], a["120"], a["130"], a["140"], a["150"])
    a["270"] = agg("270", a["100"], a["200"])
    # Liabilities — "Nợ định kỳ" is the residual after trade payables and borrowings.
    a["311"], a["320"] = c("311"), c("320")
    a["31x"] = c("310") - a["311"] - a["320"]
    a["310"] = agg("310", a["311"], a["31x"], a["320"])
    a["331"], a["338"] = c("331"), c("338")
    a["33x"] = c("330") - a["331"] - a["338"]
    a["330"] = agg("330", a["331"], a["33x"], a["338"])
    a["300"] = agg("300", a["310"], a["330"])
    # Equity — "Lợi nhuận giữ lại" is the residual within owner's equity.
    a["411"], a["412"], a["415"] = c("411"), c("412"), c("415")
    a["41x"] = c("410") - a["411"] - a["412"] - a["415"]
    a["410"] = agg("410", a["411"], a["412"], a["415"], a["41x"])
    a["430"] = c("430")
    a["400"] = agg("400", a["410"], a["430"])
    a["440"] = agg("440", a["300"], a["400"])

    denominator = {"asset": a["270"], "source": a["440"]}
    return {
        line["id"]: {"amount": a[line["id"]], "pct": _div(a[line["id"]], denominator[line["section"]])}
        for line in CONDENSED_DEFS
    }
