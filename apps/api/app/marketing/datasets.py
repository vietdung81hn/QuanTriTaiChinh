from __future__ import annotations

from decimal import Decimal
from typing import Any


def fetch_inventory_categories(conn: Any) -> list[dict]:
    sql = """
    SELECT InventoryCategoryID, InventoryCategoryCode, InventoryCategoryName
    FROM InventoryItemCategory
    ORDER BY InventoryCategoryCode
    """
    cursor = conn.cursor()
    cursor.execute(sql)
    return [{"id": str(row[0]), "code": row[1], "name": row[2]}
            for row in cursor.fetchall()]


def fetch_inventory_items(conn: Any, category_id: str) -> list[dict]:
    sql = """
    SELECT ii.InventoryItemID, ii.InventoryItemCode, ii.InventoryItemName
    FROM InventoryItem ii
    JOIN InventoryItemCategory ic ON ic.InventoryCategoryCode = ii.InventoryItemCategoryCode
    WHERE ic.InventoryCategoryID = ?
    ORDER BY ii.InventoryItemCode
    """
    cursor = conn.cursor()
    cursor.execute(sql, [category_id])
    return [{"id": str(row[0]), "code": row[1], "name": row[2]}
            for row in cursor.fetchall()]


def fetch_spend_from_accounting(
    conn: Any, inventory_item_code: str, year: int, use_oc: bool = False
) -> dict[int, Decimal]:
    col = "PurchaseAmountOC" if use_oc else "PurchaseAmount"
    sql = f"""
    SELECT MONTH(PostedDate), ISNULL(SUM({col}), 0)
    FROM PurchaseLedger
    WHERE InventoryItemCode = ?
      AND YEAR(PostedDate) = ?
    GROUP BY MONTH(PostedDate)
    """
    cursor = conn.cursor()
    cursor.execute(sql, [inventory_item_code, year])
    return {int(row[0]): Decimal(str(row[1])) for row in cursor.fetchall()}


def fetch_revenue_from_accounting(
    conn: Any, inventory_item_code: str, year: int, use_oc: bool = False
) -> dict[int, Decimal]:
    col = "SaleAmountOC" if use_oc else "SaleAmount"
    sql = f"""
    SELECT MONTH(PostedDate), ISNULL(SUM({col}), 0)
    FROM SaleLedger
    WHERE InventoryItemCode = ?
      AND YEAR(PostedDate) = ?
    GROUP BY MONTH(PostedDate)
    """
    cursor = conn.cursor()
    cursor.execute(sql, [inventory_item_code, year])
    return {int(row[0]): Decimal(str(row[1])) for row in cursor.fetchall()}
