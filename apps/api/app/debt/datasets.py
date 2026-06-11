from __future__ import annotations

from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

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
from app.debt_plans.models import DebtPlan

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
    Tổng công nợ phải thu / phải trả còn tồn đọng của tập chứng từ ĐANG LỌC.

    Áp dụng cùng bộ lọc với bảng danh sách (debt_type, account_object_id, year,
    month, date range, status, q) để các thẻ KPI khớp với dữ liệu bảng hiển thị.

    Số dư còn lại tính theo chiều của loại tài khoản, chỉ cộng phần dương:
      - Phải thu (131): remaining = SUM(DebitAmount) - SUM(CreditAmount)
      - Phải trả (331): remaining = SUM(CreditAmount) - SUM(DebitAmount)
    """
    # Inner aggregation: one row per voucher (giống get_debt_items)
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
        "    MIN(RefDate)              AS ref_date,\n"
        "    AccountNumber             AS account_number,\n"
        "    MIN(AccountObjectName)    AS account_object_name,\n"
        "    MIN(ContractCode)         AS contract_code,\n"
        "    MIN(RefNo)                AS ref_no,\n"
        "    MIN(Description)          AS description,\n"
        "    SUM(DebitAmount)          AS debit_amt,\n"
        "    SUM(CreditAmount)         AS credit_amt\n"
        "FROM AccountObjectLedger\n"
        f"{inner_where}\n"
        "GROUP BY RefID, AccountObjectID, AccountNumber"
    )

    # Số dư còn lại theo chiều loại tài khoản
    recv_rem = "(sub.debit_amt - sub.credit_amt)"
    pay_rem = "(sub.credit_amt - sub.debit_amt)"
    rem_expr = (
        f"CASE WHEN sub.account_number LIKE '{_RECV}' THEN {recv_rem} ELSE {pay_rem} END"
    )

    # Outer filters on aggregated fields (giống get_debt_items)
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
        outer_conds.append(f"({rem_expr}) > 0")
    elif filter.status == "paid":
        outer_conds.append(f"({rem_expr}) <= 0")
    if filter.q:
        like = f"%{filter.q}%"
        outer_conds.append(
            "(sub.account_object_name LIKE ? OR sub.contract_code LIKE ?"
            " OR sub.ref_no LIKE ? OR sub.description LIKE ?)"
        )
        outer_params.extend([like, like, like, like])

    outer_where = ("WHERE " + " AND ".join(outer_conds)) if outer_conds else ""
    all_params = inner_params + outer_params

    sql = (
        "SELECT\n"
        f"    ISNULL(SUM(CASE WHEN sub.account_number LIKE '{_RECV}' AND {recv_rem} > 0\n"
        f"                     THEN {recv_rem} ELSE 0 END), 0),\n"
        f"    ISNULL(SUM(CASE WHEN sub.account_number LIKE '{_PAY}' AND {pay_rem} > 0\n"
        f"                     THEN {pay_rem} ELSE 0 END), 0)\n"
        f"FROM ({inner_sql}) sub\n"
        f"{outer_where}"
    )

    cursor = conn.cursor()
    cursor.execute(sql, all_params)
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
        "    MIN(RefNo)                              AS ref_no,\n"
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
        f"HAVING (AccountNumber LIKE '{_RECV}' AND SUM(DebitAmount) > 0)\n"
        f"    OR (AccountNumber LIKE '{_PAY}' AND SUM(CreditAmount) > 0)"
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
    # sub.remaining = SUM(Debit) - SUM(Credit). Phải thu còn nợ khi > 0;
    # phải trả còn nợ khi (Credit - Debit) > 0, tức sub.remaining < 0.
    if filter.status == "outstanding":
        outer_conds.append(
            f"((sub.account_number LIKE '{_RECV}' AND sub.remaining > 0)"
            f" OR (sub.account_number LIKE '{_PAY}' AND sub.remaining < 0))"
        )
    elif filter.status == "paid":
        outer_conds.append(
            f"((sub.account_number LIKE '{_RECV}' AND sub.remaining <= 0)"
            f" OR (sub.account_number LIKE '{_PAY}' AND sub.remaining >= 0))"
        )
    if filter.q:
        like = f"%{filter.q}%"
        outer_conds.append(
            "(sub.account_object_name LIKE ? OR sub.contract_code LIKE ?"
            " OR sub.ref_no LIKE ? OR sub.description LIKE ?)"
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
        #              4=account_object_name 5=contract_code 6=ref_no 7=description
        #              8=note 9=due_date 10=SUM(Debit) 11=SUM(Credit) 12=Debit-Credit
        #              13=ref_id_str
        debt_type = "receivable" if str(row[2]).startswith("131") else "payable"
        debit = _dec(row[10])
        credit = _dec(row[11])
        # Phải thu (131): hóa đơn ghi bên Nợ, thu tiền ghi bên Có.
        # Phải trả (331): hóa đơn ghi bên Có, trả tiền ghi bên Nợ → đảo chiều.
        if debt_type == "receivable":
            amount, paid_amount = debit, credit
            remaining = debit - credit
        else:
            amount, paid_amount = credit, debit
            remaining = credit - debit

        due_date_raw = _to_date(row[9])
        if remaining > 0 and due_date_raw is not None and due_date_raw < today:
            status = "overdue"
        elif remaining > 0:
            status = "outstanding"
        else:
            status = "paid"

        row_key = f"{row[13]}|{row[3]}"
        extra = supp_map.get(row_key, {})

        items.append(
            DebtItem(
                ref_date=row[0],
                created_by=row[1],
                debt_type=debt_type,
                status=status,
                contract_code=row[5],
                ref_no=row[6],
                account_object_name=row[4],
                amount=amount,
                paid_amount=paid_amount,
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
        opening_oc = _dec(row[5])
        incurred_oc = _dec(row[6])
        collected_oc = _dec(row[7])
        closing_oc = opening_oc + incurred_oc - collected_oc

        result.append(
            DebtByCustomer(
                account_object_id=obj_id,
                account_object_name=row[1] or "",
                opening_balance=opening,
                opening_balance_oc=opening_oc,
                incurred=incurred,
                incurred_oc=incurred_oc,
                collected=collected,
                collected_oc=collected_oc,
                closing_balance=closing,
                closing_balance_oc=closing_oc,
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
        opening_oc = _dec(row[5])
        incurred_oc = _dec(row[6])
        paid_oc = _dec(row[7])
        closing_oc = opening_oc + incurred_oc - paid_oc
        result.append(
            DebtByCustomer(
                account_object_id=obj_id,
                account_object_name=row[1] or "",
                opening_balance=opening,
                opening_balance_oc=opening_oc,
                incurred=incurred,
                incurred_oc=incurred_oc,
                collected=paid,
                collected_oc=paid_oc,
                closing_balance=closing,
                closing_balance_oc=closing_oc,
            )
        )

    result.sort(key=lambda x: x.closing_balance, reverse=True)
    return result


# ---------------------------------------------------------------------------
# Schedule KPI (Lịch Công Nợ top cards) — đọc từ PostgreSQL `debt_plans`
# ---------------------------------------------------------------------------

def get_schedule_kpi(
    db: Session, tid: UUID, year: int, month: int, debt_type: str
) -> DebtScheduleKpi:
    month_start = date(year, month, 1)
    month_end = date(year + 1, 1, 1) if month == 12 else date(year, month + 1, 1)
    today = date.today()

    remaining_expr = DebtPlan.amount_vnd - DebtPlan.paid_amount
    base = [
        DebtPlan.tenant_id == tid,
        DebtPlan.payment_status != "paid",
        DebtPlan.due_date >= month_start,
        DebtPlan.due_date < month_end,
    ]

    expected_inflow = Decimal(0)
    if debt_type in ("all", "receivable"):
        expected_inflow = _dec(
            db.scalar(
                select(func.coalesce(func.sum(remaining_expr), 0)).where(
                    *base, DebtPlan.plan_type == "receivable"
                )
            )
        )

    expected_outflow = Decimal(0)
    if debt_type in ("all", "payable"):
        expected_outflow = _dec(
            db.scalar(
                select(func.coalesce(func.sum(remaining_expr), 0)).where(
                    *base, DebtPlan.plan_type == "payable"
                )
            )
        )

    overdue_filters: list[Any] = [
        DebtPlan.tenant_id == tid,
        DebtPlan.payment_status != "paid",
        DebtPlan.due_date < today,
    ]
    if debt_type in ("receivable", "payable"):
        overdue_filters.append(DebtPlan.plan_type == debt_type)
    overdue_count = int(
        db.scalar(select(func.count()).select_from(DebtPlan).where(*overdue_filters)) or 0
    )

    return DebtScheduleKpi(
        expected_inflow=expected_inflow,
        expected_outflow=expected_outflow,
        net_expected=expected_inflow - expected_outflow,
        overdue_count=overdue_count,
    )


# ---------------------------------------------------------------------------
# Schedule events (Lịch Công Nợ calendar cells) — đọc từ PostgreSQL `debt_plans`
# ---------------------------------------------------------------------------

def get_schedule_events(
    db: Session,
    tid: UUID,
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

    filters: list[Any] = [
        DebtPlan.tenant_id == tid,
        DebtPlan.payment_status != "paid",
        DebtPlan.due_date >= view_start,
        DebtPlan.due_date < view_end,
    ]
    if debt_type in ("receivable", "payable"):
        filters.append(DebtPlan.plan_type == debt_type)

    plans = db.scalars(
        select(DebtPlan)
        .where(*filters)
        .order_by(DebtPlan.due_date.asc(), DebtPlan.created_at.asc())
    ).all()

    today = date.today()
    events: list[DebtScheduleEvent] = []
    for p in plans:
        remaining = _dec(p.amount_vnd) - _dec(p.paid_amount)
        if remaining <= 0:
            continue
        events.append(
            DebtScheduleEvent(
                due_date=p.due_date,
                account_object_name=p.account_object_name,
                amount=remaining,
                debt_type=p.plan_type,  # type: ignore[arg-type]
                ref_no=p.ref_code,
                description=p.description,
                is_overdue=p.due_date < today,
            )
        )
    return events
