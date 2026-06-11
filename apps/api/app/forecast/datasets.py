from __future__ import annotations

from decimal import Decimal
from typing import Any

from app.forecast.schemas import ListItemInfo


def _dec(value: Any) -> Decimal:
    return Decimal(str(value if value is not None else 0))


def get_list_items(conn: Any) -> list[ListItemInfo]:
    sql = (
        "SELECT CAST(ListItemID AS NVARCHAR(50)) AS list_item_id,\n"
        "       ISNULL(ListItemCode, '') AS list_item_code,\n"
        "       ISNULL(ListItemName, '') AS list_item_name\n"
        "FROM ListItem\n"
        "ORDER BY ListItemCode, ListItemName"
    )
    cursor = conn.cursor()
    cursor.execute(sql)
    rows = cursor.fetchall()
    return [
        ListItemInfo(
            list_item_id=str(row[0]),
            list_item_code=str(row[1]),
            list_item_name=str(row[2]),
        )
        for row in rows
        if row[0]
    ]


def get_actuals_by_list_item_ids(
    conn: Any,
    start_year: int,
    start_month: int,
    end_year: int,
    end_month: int,
    list_item_ids: list[str],
) -> dict[str, dict[int, Decimal]]:
    """
    Return {list_item_id: {period_key: amount}} for the given date range.
    period_key = year * 100 + month  (e.g. 202511 for Nov 2025)
    """
    if not list_item_ids:
        return {}

    placeholders = ", ".join("?" for _ in list_item_ids)
    start_pk = start_year * 100 + start_month
    end_pk = end_year * 100 + end_month

    # Source actuals from the cash/bank leg of GeneralLedger (the consolidated ledger)
    # rather than only the 4 cash/bank document tables. Pure accounting entries — e.g.
    # FX revaluation (Nợ 1122/Có 515) — have no cash document but ARE tagged with the
    # ListItemID on both legs in GeneralLedger. Summing only the cash leg (111x/112x)
    # reproduces the document-based amounts exactly while also capturing those entries.
    # Internal cash-to-cash transfers (11x ↔ 11x) are excluded so they don't double-count.
    sql = (
        "SELECT CAST(gl.ListItemID AS NVARCHAR(50))             AS list_item_id,\n"
        "       YEAR(gl.RefDate) * 100 + MONTH(gl.RefDate)      AS period_key,\n"
        "       SUM(gl.DebitAmount + gl.CreditAmount)           AS actual_amount\n"
        "FROM GeneralLedger gl\n"
        "WHERE (gl.AccountNumber LIKE '111%' OR gl.AccountNumber LIKE '112%')\n"
        "  AND NOT (gl.AccountNumber LIKE '11%' AND gl.CorrespondingAccountNumber LIKE '11%')\n"
        f"  AND CAST(gl.ListItemID AS NVARCHAR(50)) IN ({placeholders})\n"
        "  AND YEAR(gl.RefDate) * 100 + MONTH(gl.RefDate) BETWEEN ? AND ?\n"
        "GROUP BY CAST(gl.ListItemID AS NVARCHAR(50)), YEAR(gl.RefDate) * 100 + MONTH(gl.RefDate)"
    )

    params = list_item_ids + [start_pk, end_pk]
    cursor = conn.cursor()
    cursor.execute(sql, params)
    rows = cursor.fetchall()

    result: dict[str, dict[int, Decimal]] = {lid: {} for lid in list_item_ids}
    for row in rows:
        lid = str(row[0])
        period_key = int(row[1])
        amount = _dec(row[2])
        if lid in result:
            result[lid][period_key] = amount

    return result
