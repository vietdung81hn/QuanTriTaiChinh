from __future__ import annotations

from collections import defaultdict
from calendar import monthrange
from datetime import date, timedelta
from decimal import Decimal
from typing import Any

from app.cashflow.schemas import (
    CashflowByDayPoint,
    CashflowByMonthPoint,
    CashflowCategory,
    CashflowCategoryPivot,
    CashflowCategoryPivotRow,
    CashflowFilter,
    CashflowFund,
    CashflowStructureSlice,
    CashflowSummary,
    CashflowTopCounterparty,
    CashflowTransaction,
    CashflowTransactionPage,
    FundBalance,
    FundBalanceSummary,
    FundBalanceStructureSlice,
    FundHistoryPoint,
)


def _build_cashflow_base(filters: CashflowFilter) -> tuple[str, list[Any]]:
    """Build UNION ALL base query for cashflow views. Returns (sql, params).

    year/month/type/date range filters are pushed into each UNION leg so SQL Server
    can use index seeks on RefDate before the UNION merge.
    """
    leg_conds: list[str] = []
    leg_params: list[Any] = []

    if filters.year is not None:
        leg_conds.append("YEAR(RefDate) = ?")
        leg_params.append(filters.year)
    if filters.month is not None:
        leg_conds.append("MONTH(RefDate) = ?")
        leg_params.append(filters.month)
    if filters.date_from is not None:
        leg_conds.append("CAST(RefDate AS DATE) >= ?")
        leg_params.append(filters.date_from)
    if filters.date_to is not None:
        leg_conds.append("CAST(RefDate AS DATE) <= ?")
        leg_params.append(filters.date_to)

    type_indicator: int | None = None
    if filters.type == "inflow":
        type_indicator = 0
    elif filters.type == "outflow":
        type_indicator = 1

    ca_conds = list(leg_conds)
    ca_params = list(leg_params)
    if type_indicator is not None:
        ca_conds.append("CAType = ?")
        ca_params.append(type_indicator)

    ba_conds = list(leg_conds)
    ba_params = list(leg_params)
    if type_indicator is not None:
        ba_conds.append("BAType = ?")
        ba_params.append(type_indicator)

    ca_where = ("WHERE " + " AND ".join(ca_conds)) if ca_conds else ""
    ba_where = ("WHERE " + " AND ".join(ba_conds)) if ba_conds else ""

    sql = (
        "(\n"
        "    SELECT\n"
        "        RefDate, CreatedBy, CAType AS type_indicator, 'cash' AS source,\n"
        "        ReasonTypeID, AccountObjectID, AccountObjectName,\n"
        "        TotalAmount, JournalMemo, NULL AS BankAccountID, BranchID\n"
        "    FROM View_CAReceiptPayment\n"
        f"    {ca_where}\n"
        ")\n"
        "UNION ALL\n"
        "(\n"
        "    SELECT\n"
        "        RefDate, CreatedBy, BAType AS type_indicator, 'bank' AS source,\n"
        "        ReasonTypeID, AccountObjectID, AccountObjectName,\n"
        "        TotalAmount, JournalMemo, BankAccountID, BranchID\n"
        "    FROM View_BADepositWithDraw\n"
        f"    {ba_where}\n"
        ")"
    )

    return sql, ca_params + ba_params


def _build_outer_where(filters: CashflowFilter) -> tuple[str, list[Any]]:
    """Build outer WHERE clause for post-union filters: q, category_id, fund_id, group, created_by."""
    conds: list[str] = []
    params: list[Any] = []

    if filters.q:
        conds.append("(t.JournalMemo LIKE ? OR t.AccountObjectName LIKE ?)")
        like_val = f"%{filters.q}%"
        params.extend([like_val, like_val])
    if filters.category_id is not None:
        conds.append("t.ReasonTypeID = ?")
        params.append(filters.category_id)
    if filters.fund_id is not None:
        if filters.fund_id == "cash":
            conds.append("t.BankAccountID IS NULL")
        else:
            conds.append("t.BankAccountID = ?")
            params.append(filters.fund_id)
    if filters.group is not None:
        conds.append(
            "t.BranchID IN (SELECT OrganizationUnitID FROM OrganizationUnit "
            "WHERE OrganizationUnitName LIKE ?)"
        )
        params.append(f"%{filters.group}%")
    if filters.created_by is not None:
        conds.append("t.CreatedBy = ?")
        params.append(filters.created_by)

    where = ("WHERE " + " AND ".join(conds)) if conds else ""
    return where, params


def _dec(value: Any) -> Decimal:
    return Decimal(str(value if value is not None else 0))


def get_cashflow_summary(conn: Any, filters: CashflowFilter) -> CashflowSummary:
    base_sql, base_params = _build_cashflow_base(filters)
    outer_where, outer_params = _build_outer_where(filters)

    sql = (
        "SELECT\n"
        "    ISNULL(SUM(CASE WHEN t.type_indicator = 0 THEN t.TotalAmount ELSE 0 END), 0) AS total_inflow,\n"
        "    ISNULL(SUM(CASE WHEN t.type_indicator = 1 THEN t.TotalAmount ELSE 0 END), 0) AS total_outflow\n"
        f"FROM ({base_sql}) t\n"
        f"{outer_where}"
    )
    cursor = conn.cursor()
    cursor.execute(sql, base_params + outer_params)
    row = cursor.fetchone()
    total_inflow = _dec(row[0])
    total_outflow = _dec(row[1])
    return CashflowSummary(
        total_inflow=total_inflow,
        total_outflow=total_outflow,
        net_cashflow=total_inflow - total_outflow,
    )


def get_cashflow_transactions(conn: Any, filters: CashflowFilter) -> CashflowTransactionPage:
    base_sql, base_params = _build_cashflow_base(filters)
    outer_where, outer_params = _build_outer_where(filters)

    count_sql = f"SELECT COUNT(*) FROM ({base_sql}) t {outer_where}"
    cursor = conn.cursor()
    cursor.execute(count_sql, base_params + outer_params)
    total: int = cursor.fetchone()[0]

    offset = (filters.page - 1) * filters.page_size
    items_sql = (
        "SELECT\n"
        "    t.RefDate, t.CreatedBy, t.type_indicator, t.source,\n"
        "    ou.OrganizationUnitName AS group_name,\n"
        "    COALESCE(rt.ReasonTypeName, N'Không phân loại') AS category_name,\n"
        "    CASE WHEN t.BankAccountID IS NULL THEN N'Tiền mặt' ELSE COALESCE(ba.BankAccountNumber, N'Tài khoản ngân hàng') END AS fund_name,\n"
        "    t.AccountObjectName, t.TotalAmount, t.JournalMemo\n"
        f"FROM ({base_sql}) t\n"
        "LEFT JOIN CABAReasonType rt ON rt.ReasonTypeID = t.ReasonTypeID\n"
        "LEFT JOIN BankAccount ba ON ba.BankAccountID = t.BankAccountID\n"
        "LEFT JOIN OrganizationUnit ou ON ou.OrganizationUnitID = t.BranchID\n"
        f"{outer_where}\n"
        "ORDER BY t.RefDate DESC\n"
        "OFFSET ? ROWS FETCH NEXT ? ROWS ONLY"
    )
    cursor.execute(items_sql, base_params + outer_params + [offset, filters.page_size])
    rows = cursor.fetchall()

    items: list[CashflowTransaction] = []
    for row in rows:
        flow_type = "inflow" if row[2] == 0 else "outflow"
        items.append(
            CashflowTransaction(
                ref_date=row[0],
                created_by=row[1],
                flow_type=flow_type,
                source=row[3],
                group_name=row[4],
                category_name=row[5],
                fund_name=row[6],
                customer_name=row[7] if flow_type == "inflow" else None,
                supplier_name=row[7] if flow_type == "outflow" else None,
                contract_code=None,
                invoice_no=None,
                amount=_dec(row[8]),
                description=row[9],
                note=None,
            )
        )

    return CashflowTransactionPage(
        items=items,
        total=total,
        page=filters.page,
        page_size=filters.page_size,
    )


def _fill_day_series(
    rows: list[CashflowByDayPoint], filters: CashflowFilter
) -> list[CashflowByDayPoint]:
    """Fill missing dates with zero so the chart X-axis is continuous."""
    if filters.date_from and filters.date_to:
        start, end = filters.date_from, filters.date_to
    elif filters.month and filters.year:
        start = date(filters.year, filters.month, 1)
        last_day = monthrange(filters.year, filters.month)[1]
        end = min(date(filters.year, filters.month, last_day), date.today())
    else:
        return rows

    existing = {r.date: r for r in rows}
    result: list[CashflowByDayPoint] = []
    current = start
    while current <= end:
        result.append(
            existing.get(current)
            or CashflowByDayPoint(date=current, inflow=Decimal(0), outflow=Decimal(0))
        )
        current += timedelta(days=1)
    return result


def get_cashflow_by_day(conn: Any, filters: CashflowFilter) -> list[CashflowByDayPoint]:
    base_sql, base_params = _build_cashflow_base(filters)
    outer_where, outer_params = _build_outer_where(filters)

    sql = (
        "SELECT\n"
        "    CAST(t.RefDate AS DATE) AS txn_date,\n"
        "    ISNULL(SUM(CASE WHEN t.type_indicator = 0 THEN t.TotalAmount ELSE 0 END), 0) AS inflow,\n"
        "    ISNULL(SUM(CASE WHEN t.type_indicator = 1 THEN t.TotalAmount ELSE 0 END), 0) AS outflow\n"
        f"FROM ({base_sql}) t\n"
        f"{outer_where}\n"
        "GROUP BY CAST(t.RefDate AS DATE)\n"
        "ORDER BY txn_date"
    )
    cursor = conn.cursor()
    cursor.execute(sql, base_params + outer_params)
    rows = [
        CashflowByDayPoint(date=row[0], inflow=_dec(row[1]), outflow=_dec(row[2]))
        for row in cursor.fetchall()
    ]
    return _fill_day_series(rows, filters)


def get_cashflow_by_month(conn: Any, filters: CashflowFilter) -> list[CashflowByMonthPoint]:
    year = filters.year or date.today().year
    base_sql, base_params = _build_cashflow_base(filters)
    outer_where, outer_params = _build_outer_where(filters)

    sql = (
        "SELECT\n"
        "    MONTH(t.RefDate) AS mo,\n"
        "    ISNULL(SUM(CASE WHEN t.type_indicator = 0 THEN t.TotalAmount ELSE 0 END), 0) AS inflow,\n"
        "    ISNULL(SUM(CASE WHEN t.type_indicator = 1 THEN t.TotalAmount ELSE 0 END), 0) AS outflow\n"
        f"FROM ({base_sql}) t\n"
        f"{outer_where}\n"
        "GROUP BY MONTH(t.RefDate)\n"
        "ORDER BY mo"
    )
    cursor = conn.cursor()
    cursor.execute(sql, base_params + outer_params)
    rows = cursor.fetchall()

    monthly: dict[int, tuple[Decimal, Decimal]] = {}
    for row in rows:
        monthly[row[0]] = (_dec(row[1]), _dec(row[2]))

    result = []
    for m in range(1, 13):
        inf, outf = monthly.get(m, (Decimal(0), Decimal(0)))
        result.append(
            CashflowByMonthPoint(
                year=year, month=m, inflow=inf, outflow=outf, net_cashflow=inf - outf
            )
        )
    return result


def _get_structure(
    conn: Any, filters: CashflowFilter, flow_type: int
) -> list[CashflowStructureSlice]:
    # Short-circuit when type filter excludes this flow direction
    if flow_type == 0 and filters.type == "outflow":
        return []
    if flow_type == 1 and filters.type == "inflow":
        return []

    year = filters.year or date.today().year
    all_pairs = (
        [("CAReceipt", "CAReceiptDetail", False), ("BADeposit", "BADepositDetail", True)]
        if flow_type == 0
        else [("CAPayment", "CAPaymentDetail", False), ("BAWithDraw", "BAWithDrawDetail", True)]
    )

    # Restrict to cash-only or bank-only legs based on fund_id
    if filters.fund_id == "cash":
        active_pairs = [(m, d, ib) for m, d, ib in all_pairs if not ib]
    elif filters.fund_id is not None:
        active_pairs = [(m, d, ib) for m, d, ib in all_pairs if ib]
    else:
        active_pairs = all_pairs

    if not active_pairs:
        return []

    legs: list[str] = []
    all_leg_params: list[Any] = []
    for master, detail, is_bank in active_pairs:
        where_parts = ["r.IsPostedFinance = 1", "YEAR(r.RefDate) = ?"]
        lp: list[Any] = [year]
        if filters.month is not None:
            where_parts.append("MONTH(r.RefDate) = ?")
            lp.append(filters.month)
        if filters.date_from is not None:
            where_parts.append("CAST(r.RefDate AS DATE) >= ?")
            lp.append(filters.date_from)
        if filters.date_to is not None:
            where_parts.append("CAST(r.RefDate AS DATE) <= ?")
            lp.append(filters.date_to)
        if is_bank and filters.fund_id and filters.fund_id != "cash":
            where_parts.append("r.BankAccountID = ?")
            lp.append(filters.fund_id)
        if filters.category_id is not None:
            where_parts.append("r.ReasonTypeID = ?")
            lp.append(filters.category_id)
        if filters.q:
            where_parts.append("(r.JournalMemo LIKE ? OR r.AccountObjectName LIKE ?)")
            lp.extend([f"%{filters.q}%", f"%{filters.q}%"])
        where_clause = " AND ".join(where_parts)
        leg = (
            "SELECT COALESCE(li.ListItemName, N'Không phân loại') AS category_name,\n"
            "       SUM(det.Amount) AS amount\n"
            f"FROM {master} r\n"
            f"JOIN {detail} det ON det.RefID = r.RefID\n"
            "LEFT JOIN ListItem li ON li.ListItemID = det.ListItemID\n"
            f"WHERE {where_clause}\n"
            "GROUP BY COALESCE(li.ListItemName, N'Không phân loại')"
        )
        legs.append(leg)
        all_leg_params.extend(lp)

    sql = (
        "SELECT category_name, SUM(amount) AS amount\n"
        "FROM (\n"
        + "\nUNION ALL\n".join(legs)
        + "\n) sub\n"
        "GROUP BY category_name\n"
        "ORDER BY amount DESC"
    )
    cursor = conn.cursor()
    cursor.execute(sql, all_leg_params)
    rows = cursor.fetchall()

    if not rows:
        return []

    total = sum(_dec(r[1]) for r in rows)
    if total == 0:
        return []

    return [
        CashflowStructureSlice(
            category_name=row[0],
            amount=_dec(row[1]),
            ratio=float(_dec(row[1]) / total),
        )
        for row in rows
    ]


def get_inflow_structure(conn: Any, filters: CashflowFilter) -> list[CashflowStructureSlice]:
    return _get_structure(conn, filters, 0)


def get_outflow_structure(conn: Any, filters: CashflowFilter) -> list[CashflowStructureSlice]:
    return _get_structure(conn, filters, 1)


def _get_top_counterparties(
    conn: Any, filters: CashflowFilter, flow_type: int, limit: int
) -> list[CashflowTopCounterparty]:
    base_sql, base_params = _build_cashflow_base(filters)
    outer_where, outer_params = _build_outer_where(filters)

    # Combine outer filters with the mandatory flow-direction constraint
    if outer_where:
        combined_where = outer_where + " AND t.type_indicator = ?"
    else:
        combined_where = "WHERE t.type_indicator = ?"

    ao_filter = "ao.IsCustomer = 1" if flow_type == 0 else "ao.IsVendor = 1"

    sql = (
        f"SELECT TOP {limit}\n"
        "    t.AccountObjectID, t.AccountObjectName,\n"
        "    SUM(t.TotalAmount) AS total_amount\n"
        f"FROM ({base_sql}) t\n"
        f"JOIN AccountObject ao ON ao.AccountObjectID = t.AccountObjectID AND {ao_filter}\n"
        f"{combined_where}\n"
        "GROUP BY t.AccountObjectID, t.AccountObjectName\n"
        "ORDER BY total_amount DESC"
    )
    cursor = conn.cursor()
    cursor.execute(sql, base_params + outer_params + [flow_type])
    rows = cursor.fetchall()

    if not rows:
        return []

    grand_total = sum(_dec(r[2]) for r in rows)
    return [
        CashflowTopCounterparty(
            account_object_id=str(row[0]) if row[0] is not None else "",
            account_object_name=row[1] or "",
            total_amount=_dec(row[2]),
            ratio=float(_dec(row[2]) / grand_total) if grand_total else 0.0,
        )
        for row in rows
    ]


def get_top_customers(
    conn: Any, filters: CashflowFilter, limit: int = 10
) -> list[CashflowTopCounterparty]:
    return _get_top_counterparties(conn, filters, 0, limit)


def get_top_suppliers(
    conn: Any, filters: CashflowFilter, limit: int = 10
) -> list[CashflowTopCounterparty]:
    return _get_top_counterparties(conn, filters, 1, limit)


def get_category_pivot(conn: Any, filters: CashflowFilter) -> CashflowCategoryPivot:
    year = filters.year or date.today().year

    all_legs_config = [
        (0, "CAReceipt",  "CAReceiptDetail",  False),
        (1, "CAPayment",  "CAPaymentDetail",  False),
        (0, "BADeposit",  "BADepositDetail",  True),
        (1, "BAWithDraw", "BAWithDrawDetail", True),
    ]
    # Apply type filter
    if filters.type == "inflow":
        all_legs_config = [(ti, m, d, ib) for ti, m, d, ib in all_legs_config if ti == 0]
    elif filters.type == "outflow":
        all_legs_config = [(ti, m, d, ib) for ti, m, d, ib in all_legs_config if ti == 1]
    # Apply fund filter
    if filters.fund_id == "cash":
        all_legs_config = [(ti, m, d, ib) for ti, m, d, ib in all_legs_config if not ib]
    elif filters.fund_id is not None:
        all_legs_config = [(ti, m, d, ib) for ti, m, d, ib in all_legs_config if ib]

    if not all_legs_config:
        return CashflowCategoryPivot(
            year=year,
            rows=[],
            net_by_month={m: Decimal(0) for m in range(1, 13)},
            grand_net=Decimal(0),
        )

    _leg_tmpl = (
        "SELECT {ti} AS type_indicator,\n"
        "       COALESCE(li.ListItemName, N'Không phân loại') AS category_name,\n"
        "       MONTH(r.RefDate) AS mo,\n"
        "       SUM(det.Amount) AS amount\n"
        "FROM {master} r\n"
        "JOIN {detail} det ON det.RefID = r.RefID\n"
        "LEFT JOIN ListItem li ON li.ListItemID = det.ListItemID\n"
        "WHERE {where_clause}\n"
        "GROUP BY COALESCE(li.ListItemName, N'Không phân loại'), MONTH(r.RefDate)"
    )

    legs: list[str] = []
    params: list[Any] = []
    for ti, master, detail, is_bank in all_legs_config:
        where_parts = ["r.IsPostedFinance = 1", "YEAR(r.RefDate) = ?"]
        lp: list[Any] = [year]
        if filters.date_from is not None:
            where_parts.append("CAST(r.RefDate AS DATE) >= ?")
            lp.append(filters.date_from)
        if filters.date_to is not None:
            where_parts.append("CAST(r.RefDate AS DATE) <= ?")
            lp.append(filters.date_to)
        if is_bank and filters.fund_id and filters.fund_id != "cash":
            where_parts.append("r.BankAccountID = ?")
            lp.append(filters.fund_id)
        if filters.category_id is not None:
            where_parts.append("r.ReasonTypeID = ?")
            lp.append(filters.category_id)
        if filters.q:
            where_parts.append("(r.JournalMemo LIKE ? OR r.AccountObjectName LIKE ?)")
            lp.extend([f"%{filters.q}%", f"%{filters.q}%"])
        legs.append(_leg_tmpl.format(ti=ti, master=master, detail=detail, where_clause=" AND ".join(where_parts)))
        params.extend(lp)

    sql = "\nUNION ALL\n".join(legs) + "\nORDER BY type_indicator, category_name, mo"

    cursor = conn.cursor()
    cursor.execute(sql, params)
    raw_rows = cursor.fetchall()

    row_map: dict[tuple[int, str], dict[int, Decimal]] = defaultdict(dict)
    for raw in raw_rows:
        key = (int(raw[0]), str(raw[1]))
        mo = int(raw[2])
        row_map[key][mo] = row_map[key].get(mo, Decimal(0)) + _dec(raw[3])

    pivot_rows: list[CashflowCategoryPivotRow] = []
    inflow_totals: dict[int, Decimal] = defaultdict(Decimal)
    outflow_totals: dict[int, Decimal] = defaultdict(Decimal)

    for (type_ind, cat_name), monthly in sorted(row_map.items()):
        flow_type = "inflow" if type_ind == 0 else "outflow"
        full_monthly = {m: monthly.get(m, Decimal(0)) for m in range(1, 13)}
        grand_total = sum(full_monthly.values())
        pivot_rows.append(
            CashflowCategoryPivotRow(
                flow_type=flow_type,
                category_name=cat_name,
                monthly=full_monthly,
                grand_total=grand_total,
            )
        )
        for m, amt in full_monthly.items():
            if type_ind == 0:
                inflow_totals[m] += amt
            else:
                outflow_totals[m] += amt

    net_by_month = {m: inflow_totals[m] - outflow_totals[m] for m in range(1, 13)}
    grand_net = sum(net_by_month.values())

    return CashflowCategoryPivot(
        year=year,
        rows=pivot_rows,
        net_by_month=net_by_month,
        grand_net=grand_net,
    )


def get_fund_balances(conn: Any, as_of_date: date) -> FundBalanceSummary:
    # 111% = cash on hand ("Tiền mặt") — group all as one fund regardless of BankAccountID
    # 112% = bank deposits — group by BankAccountID → BankAccountNumber
    sql = (
        "SELECT\n"
        "    CASE\n"
        "        WHEN gl.AccountNumber LIKE '111%'  THEN N'Tiền mặt'\n"
        "        WHEN gl.AccountNumber LIKE '1281%' THEN ISNULL(ba.BankAccountNumber, N'Tiết kiệm')\n"
        "        WHEN ba.BankAccountNumber IS NOT NULL THEN ba.BankAccountNumber\n"
        "        ELSE N'Tiền gửi khác'\n"
        "    END AS fund_name,\n"
        "    CASE WHEN gl.AccountNumber LIKE '111%' THEN NULL ELSE gl.BankAccountID END AS bank_account_id,\n"
        "    SUM(gl.DebitAmount - gl.CreditAmount) AS balance,\n"
        "    CASE\n"
        "        WHEN gl.AccountNumber LIKE '111%'  THEN 'cash'\n"
        "        WHEN gl.AccountNumber LIKE '1281%' THEN 'savings'\n"
        "        ELSE 'bank'\n"
        "    END AS fund_type\n"
        "FROM GeneralLedger gl\n"
        "LEFT JOIN BankAccount ba ON ba.BankAccountID = gl.BankAccountID\n"
        "WHERE (gl.AccountNumber LIKE '111%' OR gl.AccountNumber LIKE '112%' OR gl.AccountNumber LIKE '1281%')\n"
        "  AND CAST(gl.RefDate AS DATE) <= ?\n"
        "GROUP BY\n"
        "    CASE\n"
        "        WHEN gl.AccountNumber LIKE '111%'  THEN N'Tiền mặt'\n"
        "        WHEN gl.AccountNumber LIKE '1281%' THEN ISNULL(ba.BankAccountNumber, N'Tiết kiệm')\n"
        "        WHEN ba.BankAccountNumber IS NOT NULL THEN ba.BankAccountNumber\n"
        "        ELSE N'Tiền gửi khác'\n"
        "    END,\n"
        "    CASE WHEN gl.AccountNumber LIKE '111%' THEN NULL ELSE gl.BankAccountID END,\n"
        "    CASE\n"
        "        WHEN gl.AccountNumber LIKE '111%'  THEN 'cash'\n"
        "        WHEN gl.AccountNumber LIKE '1281%' THEN 'savings'\n"
        "        ELSE 'bank'\n"
        "    END\n"
        "HAVING SUM(gl.DebitAmount - gl.CreditAmount) <> 0\n"
        "ORDER BY balance DESC"
    )
    cursor = conn.cursor()
    cursor.execute(sql, [as_of_date])
    rows = cursor.fetchall()

    # row: 0=fund_name, 1=bank_account_id, 2=balance, 3=fund_type
    raw = [
        {
            "fund_name": row[0],
            "bank_account_id": str(row[1]) if row[1] is not None else None,
            "balance": _dec(row[2]),
            "fund_type": row[3],
        }
        for row in rows
    ]
    total_balance = sum(f["balance"] for f in raw)

    funds = [
        FundBalance(
            fund_name=f["fund_name"],
            bank_account_id=f["bank_account_id"],
            balance=f["balance"],
            ratio=float(f["balance"] / total_balance) if total_balance else 0.0,
            fund_type=f["fund_type"],
        )
        for f in raw
    ]

    return FundBalanceSummary(as_of_date=as_of_date, total_balance=total_balance, funds=funds)


def get_fund_balance_structure(conn: Any, as_of_date: date) -> list[FundBalanceStructureSlice]:
    summary = get_fund_balances(conn, as_of_date)
    return [
        FundBalanceStructureSlice(fund_name=f.fund_name, balance=f.balance, ratio=f.ratio)
        for f in summary.funds
    ]


def get_fund_history(
    conn: Any, bank_account_id: str, year: int, month: int | None = None
) -> list[FundHistoryPoint]:
    conds: list[str] = [
        "(gl.AccountNumber LIKE '111%' OR gl.AccountNumber LIKE '112%' OR gl.AccountNumber LIKE '1281%')",
        "YEAR(gl.RefDate) = ?",
    ]
    params: list[Any] = [year]

    if bank_account_id == "cash":
        conds.append("gl.BankAccountID IS NULL")
    elif bank_account_id != "all":
        conds.append("gl.BankAccountID = ?")
        params.append(bank_account_id)

    if month is not None:
        conds.append("MONTH(gl.RefDate) = ?")
        params.append(month)

    where = " AND ".join(conds)
    sql = (
        "SELECT\n"
        "    CAST(gl.RefDate AS DATE) AS txn_date,\n"
        "    SUM(gl.DebitAmount) AS inflow,\n"
        "    SUM(gl.CreditAmount) AS outflow\n"
        "FROM GeneralLedger gl\n"
        f"WHERE {where}\n"
        "GROUP BY CAST(gl.RefDate AS DATE)\n"
        "ORDER BY txn_date"
    )
    cursor = conn.cursor()
    cursor.execute(sql, params)
    return [
        FundHistoryPoint(date=row[0], inflow=_dec(row[1]), outflow=_dec(row[2]))
        for row in cursor.fetchall()
    ]


def get_categories(conn: Any) -> list[CashflowCategory]:
    sql = "SELECT ReasonTypeID, ReasonTypeName FROM CABAReasonType ORDER BY ReasonTypeName"
    cursor = conn.cursor()
    cursor.execute(sql)
    return [
        CashflowCategory(category_id=row[0], category_name=row[1] or "", flow_hint=None)
        for row in cursor.fetchall()
    ]


def get_funds(conn: Any) -> list[CashflowFund]:
    sql = "SELECT BankAccountID, BankAccountNumber FROM BankAccount ORDER BY BankAccountNumber"
    cursor = conn.cursor()
    cursor.execute(sql)
    funds = [CashflowFund(fund_id="cash", fund_name="Tiền mặt")]
    for row in cursor.fetchall():
        funds.append(CashflowFund(fund_id=str(row[0]), fund_name=row[1] or str(row[0])))
    return funds
