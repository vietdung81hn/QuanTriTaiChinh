"""SQL Server lookup queries for debt plan dropdowns.

AccountObject and ExpenseItem live on the tenant SQL Server. These functions
open a pyodbc cursor (caller-supplied connection) and return JSON-friendly
lists.
"""

from __future__ import annotations

from typing import Any


def fetch_account_objects(
    conn: Any,
    role: str = "all",
    q: str | None = None,
    limit: int = 200,
) -> list[dict]:
    """List AccountObject from the tenant DB.

    role:
      - 'customer'  → companies tagged as customer (objects linked to AR 131%)
      - 'supplier'  → tagged as supplier (AP 331%)
      - 'employee'  → tagged as employee
      - 'all'       → no filter
    The role filter inspects `AccountObjectGroupList` which is a comma-/JSON-
    serialised list of group codes. MISA conventions:
      KH = customer, NCC = supplier, NV = employee.
    """
    role = (role or "all").lower()
    where = []
    params: list[Any] = []

    if role == "customer":
        where.append("IsCustomer = 1")
    elif role == "supplier":
        where.append("IsVendor = 1")
    elif role == "employee":
        where.append("IsEmployee = 1")

    if q:
        where.append("(AccountObjectCode LIKE ? OR AccountObjectName LIKE ?)")
        params.extend([f"%{q}%", f"%{q}%"])

    where_sql = ("WHERE " + " AND ".join(where)) if where else ""
    sql = (
        "SELECT TOP (?) "
        "  CAST(AccountObjectID AS varchar(64)) AS id, "
        "  AccountObjectCode AS code, "
        "  AccountObjectName AS name "
        "FROM AccountObject "
        f"{where_sql} "
        "ORDER BY AccountObjectCode"
    )
    params = [int(limit), *params]
    cursor = conn.cursor()
    cursor.execute(sql, params)
    return [{"id": str(row[0]), "code": row[1], "name": row[2]} for row in cursor.fetchall()]


def fetch_expense_items(conn: Any, q: str | None = None, limit: int = 500) -> list[dict]:
    """List ExpenseItem (hạng mục chi phí) from the tenant DB."""
    where = []
    params: list[Any] = []
    if q:
        where.append("(ExpenseItemCode LIKE ? OR ExpenseItemName LIKE ?)")
        params.extend([f"%{q}%", f"%{q}%"])
    where_sql = ("WHERE " + " AND ".join(where)) if where else ""
    sql = (
        "SELECT TOP (?) "
        "  CAST(ExpenseItemID AS varchar(64)) AS id, "
        "  ExpenseItemCode AS code, "
        "  ExpenseItemName AS name "
        "FROM ExpenseItem "
        f"{where_sql} "
        "ORDER BY ExpenseItemCode"
    )
    params = [int(limit), *params]
    cursor = conn.cursor()
    cursor.execute(sql, params)
    return [{"id": str(row[0]), "code": row[1], "name": row[2]} for row in cursor.fetchall()]
