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

    sql = (
        "SELECT CAST(det.ListItemID AS NVARCHAR(50))          AS list_item_id,\n"
        "       YEAR(r.RefDate) * 100 + MONTH(r.RefDate)      AS period_key,\n"
        "       SUM(det.Amount)                                AS actual_amount\n"
        "FROM (\n"
        "    SELECT RefID, RefDate FROM CAReceipt\n"
        "    UNION ALL\n"
        "    SELECT RefID, RefDate FROM CAPayment\n"
        "    UNION ALL\n"
        "    SELECT RefID, RefDate FROM BADeposit\n"
        "    UNION ALL\n"
        "    SELECT RefID, RefDate FROM BAWithDraw\n"
        ") r\n"
        "JOIN (\n"
        "    SELECT RefID, Amount, ListItemID FROM CAReceiptDetail\n"
        "    UNION ALL\n"
        "    SELECT RefID, Amount, ListItemID FROM CAPaymentDetail\n"
        "    UNION ALL\n"
        "    SELECT RefID, Amount, ListItemID FROM BADepositDetail\n"
        "    UNION ALL\n"
        "    SELECT RefID, Amount, ListItemID FROM BAWithDrawDetail\n"
        ") det ON det.RefID = r.RefID\n"
        f"WHERE CAST(det.ListItemID AS NVARCHAR(50)) IN ({placeholders})\n"
        "  AND YEAR(r.RefDate) * 100 + MONTH(r.RefDate) BETWEEN ? AND ?\n"
        "GROUP BY CAST(det.ListItemID AS NVARCHAR(50)), YEAR(r.RefDate) * 100 + MONTH(r.RefDate)"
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
