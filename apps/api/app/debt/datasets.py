from __future__ import annotations

from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Any

from app.debt.schemas import (
    DebtByCustomer,
    DebtDashboard,
    DebtFilter,
    DebtItem,
    DebtItemPage,
    DebtScheduleEvent,
    DebtScheduleKpi,
    DebtSummary,
)

_RECV = "131%"
_PAY = "331%"


def _resolve_period(
    year: int,
    month: int | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> tuple[date, date]:
    """Return (period_start, period_end) where period_end is exclusive."""
    if month is not None:
        ps = date(year, month, 1)
        pe = date(year + 1, 1, 1) if month == 12 else date(year, month + 1, 1)
    elif date_from is not None or date_to is not None:
        ps = date_from if date_from is not None else date(year, 1, 1)
        pe = (date_to + timedelta(days=1)) if date_to is not None else date(year + 1, 1, 1)
    else:
        ps = date(year, 1, 1)
        pe = date(year + 1, 1, 1)
    return ps, pe


def _dec(value: Any) -> Decimal:
    return Decimal(str(value if value is not None else 0))


def _to_date(value: Any) -> date | None:
    """Normalize pyodbc date/datetime to Python date."""
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    return None


# ---------------------------------------------------------------------------
# T006 — Summary KPI (Tab Bảng top cards)
# ---------------------------------------------------------------------------

def get_debt_summary(conn: Any, filter: DebtFilter) -> DebtSummary:
    """
    Total outstanding receivable / payable across all history.
    Year/month/date filters are intentionally NOT applied — summary always
    reflects current total outstanding so it matches the dashboard closing balance.
    Filters applied: debt_type, account_object_id.
    """
    inner_conds: list[str] = []
    inner_params: list[Any] = []

    if filter.debt_type == "receivable":
        inner_conds.append(f"AccountNumber LIKE '{_RECV}'")
    elif filter.debt_type == "payable":
        inner_conds.append(f"AccountNumber LIKE '{_PAY}'")
    else:
        inner_conds.append(f"(AccountNumber LIKE '{_RECV}' OR AccountNumber LIKE '{_PAY}')")

    if filter.account_object_id is not None:
        inner_conds.append("AccountObjectID = ?")
        inner_params.append(filter.account_object_id)

    inner_where = "WHERE " + " AND ".join(inner_conds)

    sql = (
        "SELECT\n"
        "    ISNULL(SUM(CASE WHEN recv_rem > 0 THEN recv_rem ELSE 0 END), 0),\n"
        "    ISNULL(SUM(CASE WHEN pay_rem  > 0 THEN pay_rem  ELSE 0 END), 0)\n"
        "FROM (\n"
        "    SELECT\n"
        f"        CASE WHEN AccountNumber LIKE '{_RECV}'\n"
        "             THEN SUM(DebitAmount) - SUM(CreditAmount) ELSE NULL END AS recv_rem,\n"
        f"        CASE WHEN AccountNumber LIKE '{_PAY}'\n"
        "             THEN SUM(CreditAmount) - SUM(DebitAmount) ELSE NULL END AS pay_rem\n"
        "    FROM AccountObjectLedger\n"
        f"    {inner_where}\n"
        "    GROUP BY RefID, AccountObjectID, AccountNumber\n"
        "    HAVING SUM(DebitAmount) > 0\n"
        ") sub"
    )

    cursor = conn.cursor()
    cursor.execute(sql, inner_params)
    row = cursor.fetchone()
    total_receivable = _dec(row[0])
    total_payable = _dec(row[1])
    return DebtSummary(
        total_receivable=total_receivable,
        total_payable=total_payable,
        net_debt=total_receivable - total_payable,
    )


# ---------------------------------------------------------------------------
# T008 — Debt item list (Tab Bảng table)
# ---------------------------------------------------------------------------

def get_debt_items(
    conn: Any,
    filter: DebtFilter,
    supp_map: dict[str, dict],
) -> DebtItemPage:
    """
    Per-voucher rows from AccountObjectLedger grouped by (RefID, AccountObjectID).
    supp_map: {row_key: data_dict} pre-loaded from report_supplemental_data by
    the route handler — keeps datasets.py free of PostgreSQL dependencies.
    """
    # Inner aggregation: one row per voucher
    inner_conds: list[str] = []
    inner_params: list[Any] = []

    if filter.debt_type == "receivable":
        inner_conds.append(f"AccountNumber LIKE '{_RECV}'")
    elif filter.debt_type == "payable":
        inner_conds.append(f"AccountNumber LIKE '{_PAY}'")
    else:
        inner_conds.append(f"(AccountNumber LIKE '{_RECV}' OR AccountNumber LIKE '{_PAY}')")

    if filter.account_object_id is not None:
        inner_conds.append("AccountObjectID = ?")
        inner_params.append(filter.account_object_id)

    inner_where = "WHERE " + " AND ".join(inner_conds)

    inner_sql = (
        "SELECT\n"
        "    MIN(RefDate)                            AS ref_date,\n"
        "    NULL                                    AS created_by,\n"
        "    AccountNumber                           AS account_number,\n"
        "    CAST(AccountObjectID AS NVARCHAR(50))   AS account_object_id,\n"
        "    MIN(AccountObjectName)                  AS account_object_name,\n"
        "    MIN(ContractCode)                       AS contract_code,\n"
        "    MIN(InvNo)                              AS inv_no,\n"
        "    MIN(Description)                        AS description,\n"
        "    NULL                                    AS note,\n"
        "    MIN(DueDate)                            AS due_date,\n"
        "    SUM(DebitAmount)                        AS amount,\n"
        "    SUM(CreditAmount)                       AS paid_amount,\n"
        "    SUM(DebitAmount) - SUM(CreditAmount)    AS remaining,\n"
        "    CAST(RefID AS NVARCHAR(100))            AS ref_id_str\n"
        "FROM AccountObjectLedger\n"
        f"{inner_where}\n"
        "GROUP BY RefID, AccountObjectID, AccountNumber\n"
        "HAVING SUM(DebitAmount) > 0"
    )

    # Outer filters on aggregated fields
    outer_conds: list[str] = []
    outer_params: list[Any] = []

    if filter.year is not None:
        outer_conds.append("YEAR(sub.ref_date) = ?")
        outer_params.append(filter.year)
    if filter.month is not None:
        outer_conds.append("MONTH(sub.ref_date) = ?")
        outer_params.append(filter.month)
    if filter.date_from is not None:
        outer_conds.append("CAST(sub.ref_date AS DATE) >= ?")
        outer_params.append(filter.date_from)
    if filter.date_to is not None:
        outer_conds.append("CAST(sub.ref_date AS DATE) <= ?")
        outer_params.append(filter.date_to)
    if filter.status == "outstanding":
        outer_conds.append("sub.remaining > 0")
    elif filter.status == "paid":
        outer_conds.append("sub.remaining <= 0")
    if filter.q:
        like = f"%{filter.q}%"
        outer_conds.append(
            "(sub.account_object_name LIKE ? OR sub.contract_code LIKE ?"
            " OR sub.inv_no LIKE ? OR sub.description LIKE ?)"
        )
        outer_params.extend([like, like, like, like])

    outer_where = ("WHERE " + " AND ".join(outer_conds)) if outer_conds else ""
    all_params = inner_params + outer_params

    cursor = conn.cursor()

    count_sql = f"SELECT COUNT(*) FROM ({inner_sql}) sub {outer_where}"
    cursor.execute(count_sql, all_params)
    total: int = cursor.fetchone()[0]

    offset = (filter.page - 1) * filter.page_size
    data_sql = (
        f"SELECT sub.* FROM ({inner_sql}) sub\n"
        f"{outer_where}\n"
        "ORDER BY sub.ref_date DESC\n"
        "OFFSET ? ROWS FETCH NEXT ? ROWS ONLY"
    )
    cursor.execute(data_sql, all_params + [offset, filter.page_size])
    rows = cursor.fetchall()

    today = date.today()
    items: list[DebtItem] = []
    for row in rows:
        # col indices: 0=ref_date 1=created_by 2=account_number 3=account_object_id
        #              4=account_object_name 5=contract_code 6=inv_no 7=description
        #              8=note 9=due_date 10=amount 11=paid_amount 12=remaining 13=ref_id_str
        remaining = _dec(row[12])
        due_date_raw = _to_date(row[9])
        if remaining > 0 and due_date_raw is not None and due_date_raw < today:
            status = "overdue"
        elif remaining > 0:
            status = "outstanding"
        else:
            status = "paid"

        debt_type = "receivable" if str(row[2]).startswith("131") else "payable"
        row_key = f"{row[13]}|{row[3]}"
        extra = supp_map.get(row_key, {})

        items.append(
            DebtItem(
                ref_date=row[0],
                created_by=row[1],
                debt_type=debt_type,
                status=status,
                contract_code=row[5],
                inv_no=row[6],
                account_object_name=row[4],
                amount=_dec(row[10]),
                paid_amount=_dec(row[11]),
                remaining=remaining,
                due_date=row[9],
                description=row[7],
                note=row[8],
                collection_month=extra.get("collection_month"),
                manual_paid=_dec(extra["manual_paid"]) if extra.get("manual_paid") is not None else None,
                row_key=row_key,
            )
        )

    return DebtItemPage(items=items, total=total, page=filter.page, page_size=filter.page_size)


# ---------------------------------------------------------------------------
# T010 — Dashboard KPIs (period-based opening/incurred/closing)
# ---------------------------------------------------------------------------

def get_debt_dashboard(
    conn: Any,
    year: int,
    month: int | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> DebtDashboard:
    jan1, jan1_next = _resolve_period(year, month, date_from, date_to)

    sql = (
        "SELECT\n"
        # receivable opening: SUM(Debit - Credit) for 131% BEFORE period
        f"    ISNULL(SUM(CASE WHEN AccountNumber LIKE '{_RECV}' AND RefDate < ?\n"
        "                     THEN DebitAmount - CreditAmount ELSE 0 END), 0),\n"
        # receivable incurred: SUM(Debit) for 131% IN period
        f"    ISNULL(SUM(CASE WHEN AccountNumber LIKE '{_RECV}' AND RefDate >= ? AND RefDate < ?\n"
        "                     THEN DebitAmount ELSE 0 END), 0),\n"
        # collected: SUM(Credit) for 131% IN period
        f"    ISNULL(SUM(CASE WHEN AccountNumber LIKE '{_RECV}' AND RefDate >= ? AND RefDate < ?\n"
        "                     THEN CreditAmount ELSE 0 END), 0),\n"
        # payable opening: SUM(Credit - Debit) for 331% BEFORE period
        f"    ISNULL(SUM(CASE WHEN AccountNumber LIKE '{_PAY}' AND RefDate < ?\n"
        "                     THEN CreditAmount - DebitAmount ELSE 0 END), 0),\n"
        # payable incurred: SUM(Credit) for 331% IN period
        f"    ISNULL(SUM(CASE WHEN AccountNumber LIKE '{_PAY}' AND RefDate >= ? AND RefDate < ?\n"
        "                     THEN CreditAmount ELSE 0 END), 0),\n"
        # paid: SUM(Debit) for 331% IN period
        f"    ISNULL(SUM(CASE WHEN AccountNumber LIKE '{_PAY}' AND RefDate >= ? AND RefDate < ?\n"
        "                     THEN DebitAmount ELSE 0 END), 0)\n"
        "FROM AccountObjectLedger\n"
        f"WHERE AccountNumber LIKE '{_RECV}' OR AccountNumber LIKE '{_PAY}'"
    )
    params = [
        jan1,
        jan1, jan1_next,
        jan1, jan1_next,
        jan1,
        jan1, jan1_next,
        jan1, jan1_next,
    ]

    cursor = conn.cursor()
    cursor.execute(sql, params)
    row = cursor.fetchone()

    opening_recv = _dec(row[0])
    incurred_recv = _dec(row[1])
    collected = _dec(row[2])
    opening_pay = _dec(row[3])
    incurred_pay = _dec(row[4])
    paid = _dec(row[5])

    closing_recv = opening_recv + incurred_recv - collected
    closing_pay = opening_pay + incurred_pay - paid

    return DebtDashboard(
        period_year=year,
        opening_receivable=opening_recv,
        incurred_receivable=incurred_recv,
        collected=collected,
        closing_receivable=closing_recv,
        opening_payable=opening_pay,
        incurred_payable=incurred_pay,
        paid=paid,
        closing_payable=closing_pay,
        net_debt_closing=closing_recv - closing_pay,
    )


# ---------------------------------------------------------------------------
# T012 — By-customer breakdown (Dashboard receivable table)
# ---------------------------------------------------------------------------

def get_debt_by_customer(
    conn: Any,
    year: int,
    month: int | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> list[DebtByCustomer]:
    jan1, jan1_next = _resolve_period(year, month, date_from, date_to)

    # Query 1: period aggregation per customer (131% only)
    period_sql = (
        "SELECT\n"
        "    CAST(AccountObjectID AS NVARCHAR(50))       AS account_object_id,\n"
        "    MIN(AccountObjectName)                       AS account_object_name,\n"
        f"    ISNULL(SUM(CASE WHEN RefDate < ?\n"
        "                     THEN DebitAmount - CreditAmount ELSE 0 END), 0) AS opening,\n"
        f"    ISNULL(SUM(CASE WHEN RefDate >= ? AND RefDate < ?\n"
        "                     THEN DebitAmount ELSE 0 END), 0)                AS incurred,\n"
        f"    ISNULL(SUM(CASE WHEN RefDate >= ? AND RefDate < ?\n"
        "                     THEN CreditAmount ELSE 0 END), 0)               AS collected,\n"
        f"    ISNULL(SUM(CASE WHEN RefDate < ?\n"
        "                     THEN DebitAmountOC - CreditAmountOC ELSE 0 END), 0) AS opening_oc,\n"
        f"    ISNULL(SUM(CASE WHEN RefDate >= ? AND RefDate < ?\n"
        "                     THEN DebitAmountOC ELSE 0 END), 0)              AS incurred_oc,\n"
        f"    ISNULL(SUM(CASE WHEN RefDate >= ? AND RefDate < ?\n"
        "                     THEN CreditAmountOC ELSE 0 END), 0)             AS collected_oc\n"
        "FROM AccountObjectLedger\n"
        f"WHERE AccountNumber LIKE '{_RECV}'\n"
        "GROUP BY AccountObjectID"
    )
    cursor = conn.cursor()
    cursor.execute(period_sql, [jan1, jan1, jan1_next, jan1, jan1_next, jan1, jan1, jan1_next, jan1, jan1_next])
    period_rows = cursor.fetchall()

    if not period_rows:
        return []

    # Build result in Python
    # 0=account_object_id 1=account_object_name 2=opening 3=incurred 4=collected
    # 5=opening_oc 6=incurred_oc 7=collected_oc
    result: list[DebtByCustomer] = []
    for row in period_rows:
        obj_id = str(row[0])
        opening = _dec(row[2])
        incurred = _dec(row[3])
        collected = _dec(row[4])
        closing = opening + incurred - collected

        result.append(
            DebtByCustomer(
                account_object_id=obj_id,
                account_object_name=row[1] or "",
                opening_balance=opening,
                opening_balance_oc=_dec(row[5]),
                incurred=incurred,
                incurred_oc=_dec(row[6]),
                collected=collected,
                collected_oc=_dec(row[7]),
                closing_balance=closing,
            )
        )

    result.sort(key=lambda x: x.closing_balance, reverse=True)
    return result


# ---------------------------------------------------------------------------
# T013 — By-supplier breakdown (Dashboard payable table)
# ---------------------------------------------------------------------------

def get_debt_by_supplier(
    conn: Any,
    year: int,
    month: int | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> list[DebtByCustomer]:
    jan1, jan1_next = _resolve_period(year, month, date_from, date_to)

    period_sql = (
        "SELECT\n"
        "    CAST(AccountObjectID AS NVARCHAR(50))       AS account_object_id,\n"
        "    MIN(AccountObjectName)                       AS account_object_name,\n"
        f"    ISNULL(SUM(CASE WHEN RefDate < ?\n"
        "                     THEN CreditAmount - DebitAmount ELSE 0 END), 0) AS opening,\n"
        f"    ISNULL(SUM(CASE WHEN RefDate >= ? AND RefDate < ?\n"
        "                     THEN CreditAmount ELSE 0 END), 0)               AS incurred,\n"
        f"    ISNULL(SUM(CASE WHEN RefDate >= ? AND RefDate < ?\n"
        "                     THEN DebitAmount ELSE 0 END), 0)                AS paid,\n"
        f"    ISNULL(SUM(CASE WHEN RefDate < ?\n"
        "                     THEN CreditAmountOC - DebitAmountOC ELSE 0 END), 0) AS opening_oc,\n"
        f"    ISNULL(SUM(CASE WHEN RefDate >= ? AND RefDate < ?\n"
        "                     THEN CreditAmountOC ELSE 0 END), 0)             AS incurred_oc,\n"
        f"    ISNULL(SUM(CASE WHEN RefDate >= ? AND RefDate < ?\n"
        "                     THEN DebitAmountOC ELSE 0 END), 0)              AS paid_oc\n"
        "FROM AccountObjectLedger\n"
        f"WHERE AccountNumber LIKE '{_PAY}'\n"
        "GROUP BY AccountObjectID"
    )
    cursor = conn.cursor()
    cursor.execute(period_sql, [jan1, jan1, jan1_next, jan1, jan1_next, jan1, jan1, jan1_next, jan1, jan1_next])
    period_rows = cursor.fetchall()

    if not period_rows:
        return []

    # 0=account_object_id 1=account_object_name 2=opening 3=incurred 4=paid
    # 5=opening_oc 6=incurred_oc 7=paid_oc
    result: list[DebtByCustomer] = []
    for row in period_rows:
        obj_id = str(row[0])
        opening = _dec(row[2])
        incurred = _dec(row[3])
        paid = _dec(row[4])
        closing = opening + incurred - paid
        result.append(
            DebtByCustomer(
                account_object_id=obj_id,
                account_object_name=row[1] or "",
                opening_balance=opening,
                opening_balance_oc=_dec(row[5]),
                incurred=incurred,
                incurred_oc=_dec(row[6]),
                collected=paid,
                collected_oc=_dec(row[7]),
                closing_balance=closing,
            )
        )

    result.sort(key=lambda x: x.closing_balance, reverse=True)
    return result


# ---------------------------------------------------------------------------
# T014 — Schedule KPI (Lịch Công Nợ top cards)
# ---------------------------------------------------------------------------

def get_schedule_kpi(
    conn: Any, year: int, month: int, debt_type: str
) -> DebtScheduleKpi:
    month_start = date(year, month, 1)
    if month == 12:
        month_end = date(year + 1, 1, 1)
    else:
        month_end = date(year, month + 1, 1)

    account_cond: str
    if debt_type == "receivable":
        account_cond = f"AccountNumber LIKE '{_RECV}'"
    elif debt_type == "payable":
        account_cond = f"AccountNumber LIKE '{_PAY}'"
    else:
        account_cond = f"(AccountNumber LIKE '{_RECV}' OR AccountNumber LIKE '{_PAY}')"

    sql = (
        "SELECT\n"
        f"    ISNULL(SUM(CASE WHEN AccountNumber LIKE '{_RECV}'\n"
        "                        AND CAST(sub.due_date AS DATE) >= ?\n"
        "                        AND CAST(sub.due_date AS DATE) < ?\n"
        "                        AND sub.remaining > 0\n"
        "                    THEN sub.remaining ELSE 0 END), 0) AS expected_inflow,\n"
        f"    ISNULL(SUM(CASE WHEN AccountNumber LIKE '{_PAY}'\n"
        "                        AND CAST(sub.due_date AS DATE) >= ?\n"
        "                        AND CAST(sub.due_date AS DATE) < ?\n"
        "                        AND sub.remaining > 0\n"
        "                    THEN sub.remaining ELSE 0 END), 0) AS expected_outflow,\n"
        "    COUNT(CASE WHEN sub.remaining > 0\n"
        "                   AND sub.due_date IS NOT NULL\n"
        "                   AND CAST(sub.due_date AS DATE) < CAST(GETDATE() AS DATE)\n"
        "               THEN 1 ELSE NULL END)                    AS overdue_count\n"
        "FROM (\n"
        "    SELECT\n"
        "        AccountNumber,\n"
        "        MIN(DueDate)                                AS due_date,\n"
        "        SUM(DebitAmount) - SUM(CreditAmount)        AS remaining\n"
        "    FROM AccountObjectLedger\n"
        f"    WHERE {account_cond}\n"
        "      AND DueDate IS NOT NULL\n"
        "    GROUP BY RefID, AccountObjectID, AccountNumber\n"
        "    HAVING SUM(DebitAmount) > 0\n"
        ") sub"
    )
    params = [month_start, month_end, month_start, month_end]

    cursor = conn.cursor()
    cursor.execute(sql, params)
    row = cursor.fetchone()

    expected_inflow = _dec(row[0])
    expected_outflow = _dec(row[1])
    return DebtScheduleKpi(
        expected_inflow=expected_inflow,
        expected_outflow=expected_outflow,
        net_expected=expected_inflow - expected_outflow,
        overdue_count=int(row[2]) if row[2] is not None else 0,
    )


# ---------------------------------------------------------------------------
# T016 — Schedule events (Lịch Công Nợ calendar cells)
# ---------------------------------------------------------------------------

def get_schedule_events(
    conn: Any,
    year: int,
    month: int,
    week_start: date | None,
    debt_type: str,
) -> list[DebtScheduleEvent]:
    if week_start is not None:
        view_start = week_start
        view_end = week_start + timedelta(days=7)  # exclusive upper bound
    else:
        view_start = date(year, month, 1)
        view_end = date(year + 1, 1, 1) if month == 12 else date(year, month + 1, 1)

    if debt_type == "receivable":
        account_cond = f"AccountNumber LIKE '{_RECV}'"
    elif debt_type == "payable":
        account_cond = f"AccountNumber LIKE '{_PAY}'"
    else:
        account_cond = f"(AccountNumber LIKE '{_RECV}' OR AccountNumber LIKE '{_PAY}')"

    sql = (
        "SELECT\n"
        "    CAST(MIN(DueDate) AS DATE)              AS due_date,\n"
        "    MIN(AccountObjectName)                   AS account_object_name,\n"
        "    SUM(DebitAmount) - SUM(CreditAmount)     AS remaining,\n"
        "    AccountNumber,\n"
        "    MIN(RefNo)                               AS ref_no\n"
        "FROM AccountObjectLedger\n"
        f"WHERE {account_cond}\n"
        "  AND DueDate IS NOT NULL\n"
        "  AND CAST(DueDate AS DATE) >= ?\n"
        "  AND CAST(DueDate AS DATE) < ?\n"
        "GROUP BY RefID, AccountObjectID, AccountNumber\n"
        "HAVING SUM(DebitAmount) - SUM(CreditAmount) > 0\n"
        "ORDER BY CAST(MIN(DueDate) AS DATE)"
    )

    cursor = conn.cursor()
    cursor.execute(sql, [view_start, view_end])

    today = date.today()
    events: list[DebtScheduleEvent] = []
    for row in cursor.fetchall():
        # 0=due_date 1=account_object_name 2=remaining 3=account_number 4=ref_no
        due = _to_date(row[0])
        if due is None:
            continue
        debt_type_val = "receivable" if str(row[3]).startswith("131") else "payable"
        events.append(
            DebtScheduleEvent(
                due_date=due,
                account_object_name=row[1],
                amount=_dec(row[2]),
                debt_type=debt_type_val,
                ref_no=row[4],
                is_overdue=due < today,
            )
        )
    return events
