"""
Resolve financial plan rows into monthly plan + actual values.

Formula evaluation uses a safe expression parser that only allows:
- Row name references wrapped in {}: {Tên chỉ tiêu}
- Arithmetic operators: + - * /
- Parentheses
- Numeric literals
"""
from __future__ import annotations

import re
from decimal import Decimal
from uuid import UUID

from app.financial.models import FinancialPlanRow


MonthlyValues = dict[int, Decimal]  # month 1-12 → amount

ZERO = Decimal("0")


def _safe_eval(expr: str, values: dict[str, Decimal]) -> Decimal:
    """Evaluate a formula string after substituting UUID placeholders with numeric values.
    Only allows digits, dots, +-*/() and whitespace — no arbitrary code execution."""
    # Replace {name} with the value
    def replacer(m: re.Match) -> str:
        name = m.group(1)
        return str(values.get(name, ZERO))

    substituted = re.sub(r"\{([^}]+)\}", replacer, expr)

    # Validate: only digits, decimal dots, operators, parens, whitespace
    if not re.fullmatch(r"[\d\s\.\+\-\*/\(\)]+", substituted):
        return ZERO

    try:
        result = _eval_expr(substituted.strip())
        return Decimal(str(result))
    except Exception:
        return ZERO


def _eval_expr(expr: str) -> float:
    """Minimal recursive-descent math evaluator — no eval()."""
    tokens = list(_tokenize(expr))
    pos = [0]

    def peek() -> str | None:
        return tokens[pos[0]] if pos[0] < len(tokens) else None

    def consume() -> str:
        t = tokens[pos[0]]; pos[0] += 1; return t

    def parse_expr() -> float:
        left = parse_term()
        while peek() in ("+", "-"):
            op = consume()
            right = parse_term()
            left = left + right if op == "+" else left - right
        return left

    def parse_term() -> float:
        left = parse_factor()
        while peek() in ("*", "/"):
            op = consume()
            right = parse_factor()
            if op == "*":
                left = left * right
            else:
                left = left / right if right != 0 else 0.0
        return left

    def parse_factor() -> float:
        t = peek()
        if t == "(":
            consume()
            val = parse_expr()
            consume()  # ")"
            return val
        if t == "-":
            consume()
            return -parse_factor()
        return float(consume())

    return parse_expr()


def _tokenize(expr: str):
    i = 0
    while i < len(expr):
        c = expr[i]
        if c.isspace():
            i += 1
        elif c in "+-*/()":
            yield c; i += 1
        elif c.isdigit() or c == ".":
            j = i
            while j < len(expr) and (expr[j].isdigit() or expr[j] == "."):
                j += 1
            yield expr[i:j]; i = j
        else:
            i += 1


# ---- SQL Server actual data (stub — returns zeros until account mapping is wired) ----

def fetch_actuals(conn, account_config: list[dict], year: int) -> MonthlyValues:
    """Query GeneralLedger for actual data by account codes.

    account_config: [{account_code, side: "debit"|"credit"|"net", sign: 1|-1}]
    Returns dict month → Decimal amount.
    """
    if not account_config or conn is None:
        return {}

    result: dict[int, Decimal] = {}
    for item in account_config:
        code = item.get("account_code", "")
        side = item.get("side", "credit")
        sign = Decimal(str(item.get("sign", 1)))
        expense_item_id = item.get("expense_item_id")
        include_children = bool(item.get("include_children"))
        exclude_corr = [str(c) for c in (item.get("exclude_corr") or []) if str(c).strip()]
        if not code:
            continue

        if include_children:
            acc_clause, acc_param = "AccountNumber LIKE ?", f"{code}%"
        else:
            acc_clause, acc_param = "AccountNumber = ?", code
        sql = (
            "SELECT MONTH(RefDate) AS month, "
            "SUM(DebitAmount)  AS debit_total, "
            "SUM(CreditAmount) AS credit_total "
            "FROM GeneralLedger "
            f"WHERE {acc_clause} AND YEAR(RefDate) = ?"
        )
        params: list = [acc_param, year]
        if expense_item_id:
            sql += " AND ExpenseItemID = ?"
            params.append(expense_item_id)
        if exclude_corr:
            placeholders = ", ".join("?" for _ in exclude_corr)
            sql += f" AND CorrespondingAccountNumber NOT IN ({placeholders})"
            params.extend(exclude_corr)
        sql += " GROUP BY MONTH(RefDate)"

        try:
            rows = conn.execute(sql, *params).fetchall()
        except Exception:
            continue

        for row in rows:
            m = int(row.month)
            debit = Decimal(str(row.debit_total or 0))
            credit = Decimal(str(row.credit_total or 0))
            if side == "debit":
                amount = debit
            elif side == "credit":
                amount = credit
            else:  # net
                amount = debit - credit
            result[m] = result.get(m, ZERO) + amount * sign

    return result


def audit_account(conn, item: dict, year: int) -> dict:
    """Inspect one account_config item against the actual ledger for a year.

    Returns the configured side/sign plus the real debit/credit totals and a
    breakdown by corresponding account, so the AI can tell whether the chosen
    side matches the account's nature (e.g. revenue posts to credit; the large
    counterpart 911 entries are period-end closing, not business activity).
    """
    code = str(item.get("account_code", "")).strip()
    side = item.get("side", "credit")
    sign = int(item.get("sign", 1) or 1)
    expense_item_id = item.get("expense_item_id")
    include_children = bool(item.get("include_children"))

    out: dict = {
        "account_code": code,
        "side": side,
        "sign": sign,
        "include_children": include_children,
        "expense_item_id": expense_item_id,
        "expense_item_name": item.get("expense_item_name"),
        "account_name": None,
        "debit_total": 0.0,
        "credit_total": 0.0,
        "net": 0.0,
        "by_corr": [],
    }
    if not code or conn is None:
        return out

    if include_children:
        acc_clause, acc_param = "AccountNumber LIKE ?", f"{code}%"
    else:
        acc_clause, acc_param = "AccountNumber = ?", code

    where = f"{acc_clause} AND YEAR(RefDate) = ?"
    params: list = [acc_param, year]
    if expense_item_id:
        where += " AND ExpenseItemID = ?"
        params.append(expense_item_id)

    try:
        totals = conn.execute(
            "SELECT SUM(DebitAmount) AS d, SUM(CreditAmount) AS c "
            f"FROM GeneralLedger WHERE {where}",
            *params,
        ).fetchone()
        if totals is not None:
            debit = Decimal(str(totals.d or 0))
            credit = Decimal(str(totals.c or 0))
            out["debit_total"] = float(debit)
            out["credit_total"] = float(credit)
            out["net"] = float(debit - credit)
    except Exception:
        pass

    try:
        corr_rows = conn.execute(
            "SELECT TOP 6 CorrespondingAccountNumber AS corr, "
            "SUM(DebitAmount) AS d, SUM(CreditAmount) AS c "
            f"FROM GeneralLedger WHERE {where} "
            "GROUP BY CorrespondingAccountNumber "
            "ORDER BY SUM(DebitAmount) + SUM(CreditAmount) DESC",
            *params,
        ).fetchall()
        out["by_corr"] = [
            {
                "corr": r.corr,
                "debit": float(Decimal(str(r.d or 0))),
                "credit": float(Decimal(str(r.c or 0))),
            }
            for r in corr_rows
        ]
    except Exception:
        pass

    if not include_children:
        try:
            acc = conn.execute(
                "SELECT AccountName FROM Account WHERE AccountNumber = ?", code
            ).fetchone()
            if acc is not None and acc.AccountName:
                out["account_name"] = str(acc.AccountName).strip()
        except Exception:
            pass

    return out


def fetch_corresponding_accounts(conn, code: str, year: int, include_children: bool) -> list[dict]:
    """List the corresponding accounts that appear for an account in a year.

    Returns [{"corr": str, "debit": float, "credit": float}, ...] so the UI can
    let the user pick which counterparts to exclude (e.g. 911/421 closing entries).
    """
    code = str(code or "").strip()
    if not code or conn is None:
        return []

    if include_children:
        acc_clause, acc_param = "AccountNumber LIKE ?", f"{code}%"
    else:
        acc_clause, acc_param = "AccountNumber = ?", code

    try:
        rows = conn.execute(
            "SELECT CorrespondingAccountNumber AS corr, "
            "SUM(DebitAmount) AS d, SUM(CreditAmount) AS c "
            f"FROM GeneralLedger WHERE {acc_clause} AND YEAR(RefDate) = ? "
            "GROUP BY CorrespondingAccountNumber "
            "ORDER BY SUM(DebitAmount) + SUM(CreditAmount) DESC",
            acc_param, year,
        ).fetchall()
    except Exception:
        return []

    return [
        {
            "corr": str(r.corr or "").strip(),
            "debit": float(Decimal(str(r.d or 0))),
            "credit": float(Decimal(str(r.c or 0))),
        }
        for r in rows
        if str(r.corr or "").strip()
    ]


# ---- Main compute function ----

def compute_rows(
    db_rows: list[FinancialPlanRow],
    year: int,
    sql_conn=None,
) -> list[dict]:
    """Resolve all rows → list of dicts with plan/actual per month.

    Returns list preserving sort_order, each dict:
    {id, name, row_type, sort_order, account_config, formula, plan: {1..12}, actual: {1..12}}
    """
    sorted_rows = sorted(db_rows, key=lambda r: r.sort_order)

    # First pass: compute plan and actual for data rows
    plan_map: dict[str, MonthlyValues] = {}   # row_id → {month: Decimal}
    actual_map: dict[str, MonthlyValues] = {}

    for r in sorted_rows:
        rkey = r.name
        if r.row_type == "header":
            plan_map[rkey] = {}
            actual_map[rkey] = {}
        elif r.row_type == "data":
            plan_map[rkey] = r.plan_by_month()
            actual_map[rkey] = fetch_actuals(sql_conn, r.account_config or [], year)
        # formula rows resolved in second pass

    # Second pass: resolve formula rows (topological — assumes no circular refs)
    for r in sorted_rows:
        if r.row_type != "formula":
            continue
        formula = r.formula or ""
        plan_vals: MonthlyValues = {}
        actual_vals: MonthlyValues = {}
        for month in range(1, 13):
            p_ctx = {k: v.get(month, ZERO) for k, v in plan_map.items()}
            a_ctx = {k: v.get(month, ZERO) for k, v in actual_map.items()}
            plan_vals[month] = _safe_eval(formula, p_ctx)
            actual_vals[month] = _safe_eval(formula, a_ctx)
        plan_map[r.name] = plan_vals
        actual_map[r.name] = actual_vals

    result = []
    for r in sorted_rows:
        rkey = r.name
        result.append({
            "id": str(r.id),
            "name": r.name,
            "row_type": r.row_type,
            "sort_order": r.sort_order,
            "account_config": r.account_config,
            "formula": r.formula,
            "row_format": r.row_format,
            "flow_type": r.flow_type,
            "cost_type": r.cost_type,
            "plan": plan_map[rkey],
            "actual": actual_map[rkey],
            "plan_formulas": (r.plan_formulas or {}) if r.row_type == "data" else {},
        })
    return result
