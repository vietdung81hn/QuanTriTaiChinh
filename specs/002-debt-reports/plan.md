# Implementation Plan: Debt Reports

## Dependency

Do not start until Feature 001 (Cashflow Dashboard MVP) is approved.

## Backend

### Module structure

```
apps/api/app/debt/
  __init__.py
  schemas.py      # Pydantic response models (see data-model.md)
  datasets.py     # SQL Server query functions via pyodbc
  routes.py       # FastAPI router mounted at /debt
```

Register in `apps/api/app/main.py`:
```python
from app.debt.routes import router as debt_router
app.include_router(debt_router, prefix="/debt")
```

### Permission seed

Add `debt.view` to `apps/api/app/devtools/seed_foundation.py` alongside existing permissions.
No new migration needed — permissions are seeded at runtime by the seed script.
`debt.view` is a standalone permission; it does not inherit from or overlap with `cashflow.view`.

### Datasets in `datasets.py`

All functions accept a `pyodbc.Connection` (obtained from the tenant datasource) and typed filter arguments.

**`get_debt_summary(conn, filter)`**
- Aggregates `AccountObjectLedger` WHERE AccountNumber LIKE '131%'/'331%'.
- Returns `DebtSummary`.

**`get_debt_items(conn, filter) → DebtItemPage`**
- Groups `AccountObjectLedger` by `(RefID, AccountObjectID)`.
- Computes: amount = SUM(Debit), paid_amount = SUM(Credit), remaining = amount - paid_amount.
- Status: remaining > 0 AND DueDate < GETDATE() → overdue; remaining > 0 → outstanding; else paid.
- Applies keyword search on AccountObjectName, RefNo, InvNo, ContractCode, Description.
- Applies pagination.

**`get_debt_dashboard(conn, year) → DebtDashboard`**
- Opening balance = accumulated from full transaction history (all rows with RefDate < Jan 1 of year).
  No `OpeningAccountEntry` shortcut — compute directly from `AccountObjectLedger`.
  `opening_receivable = SUM(DebitAmount - CreditAmount) WHERE AccountNumber LIKE '131%' AND RefDate < period_start`
- Incurred = SUM(DebitAmount) WHERE RefDate in [Jan 1, Dec 31] of year AND '131%'.
- Collected = SUM(CreditAmount) WHERE RefDate in [Jan 1, Dec 31] of year AND '131%'.
- Closing = Opening + Incurred - Collected (computed in Python).
- Same pattern for '331%' (payable): opening uses CreditAmount - DebitAmount.

**`get_debt_by_customer(conn, year) → list[DebtByCustomer]`**
- Same period logic as dashboard but grouped by AccountObjectID.
- Overdue = SUM(remaining) WHERE DueDate < GETDATE() per customer.
- Overdue_ratio = overdue / closing_balance (0 if closing = 0).
- Weight = closing_balance / SUM(all closing_balance).
- Order by closing_balance DESC.

**`get_schedule_kpi(conn, year, month, debt_type) → DebtScheduleKpi`**
- Expected inflow = SUM(remaining) WHERE DueDate in month AND 131%.
- Expected outflow = SUM(remaining) WHERE DueDate in month AND 331%.
- Overdue_count = COUNT(vouchers) WHERE DueDate < GETDATE() AND remaining > 0.

**`get_schedule_events(conn, year, month, week_start, debt_type) → list[DebtScheduleEvent]`**
- WHERE DueDate IS NOT NULL AND remaining > 0.
- Month view: DueDate in [month start, month end].
- Week view: DueDate in [week_start, week_start + 6 days].

### API endpoints in `routes.py`

```
GET /debt/summary
GET /debt/items
GET /debt/dashboard          ?year=
GET /debt/by-customer        ?year=
GET /debt/schedule/kpi       ?year=&month=&debt_type=
GET /debt/schedule/events    ?year=&month=&debt_type=&view=month|week&week_start=
```

All endpoints:
1. Require `get_current_user` dependency.
2. Check user has `debt.view` permission via `RbacService`.
3. Require tenant datasource — call `DatasourceService` to get connection config.
4. Fire `audit_hooks.debt_report_viewed` after successful data fetch.
5. Return 502 with `datasource_connection_failed` if SQL Server is unreachable.

### Tests

File: `apps/api/tests/test_debt_datasets.py`

Mock `pyodbc.connect` to return fixture rows. Test:
- Summary: total_receivable = SUM of 131 debits minus credits with remaining > 0.
- Items pagination: page 1 returns page_size rows, total count correct.
- Items filter by debt_type: receivable returns only 131 rows.
- Items status: remaining = 0 → paid; remaining > 0 AND DueDate past → overdue.
- Dashboard: closing = opening + incurred - collected.
- Dashboard: closing_receivable matches summary total_receivable (same year).
- By-customer weights sum to 1.0.
- Schedule KPI: overdue_count counts only where DueDate < today AND remaining > 0.
- Schedule events month view: only events in requested month.
- Schedule events week view: only events in requested week.

---

## Frontend

### File structure

```
apps/web/src/pages/debt/
  DebtPage.tsx
  tabs/
    DebtTableTab.tsx
    DebtDashboardTab.tsx
    DebtScheduleTab.tsx
  components/
    DebtFilterBar.tsx
    DebtSummaryCards.tsx
    DebtDashboardKpiGrid.tsx
    DebtByCustomerTable.tsx
    DebtScheduleKpi.tsx
    DebtCalendar.tsx
    DebtWeekView.tsx
```

### Routing

Add `/debt` route in `apps/web/src/App.tsx` (lazy-loaded).
Add "Công Nợ" sidebar entry in `AppShell.tsx` under KINH DOANH section, below "Quản Trị Dòng Tiền".

### State management

`DebtPage.tsx` owns shared filter state (debt_type, status, year, month, date_from, date_to, q, customer_id, supplier_id) and passes to each tab via props.

Each tab owns its own React Query calls. On tab switch, the tab re-fetches with current filter state.

### Filter bar — 9 fields

Mirrors HCW exactly:
1. Search input (q).
2. Tất cả loại / Phải thu / Phải trả (debt_type).
3. Đang nợ / Tất cả (status).
4. Tất cả KH — customer selector (account_object_id, debt_type=receivable).
5. Tất cả NCC — supplier selector (account_object_id, debt_type=payable).
6. Người tạo (created_by — display only, filter if API supports).
7. Year selector (year).
8. Month selector (month, or "Tất cả tháng").
9. Date range (date_from, date_to).

### 4 UI states required for every data fetch

```
loading → success (has data) → success (empty) → error
```

Empty state text: "Chưa có công nợ nào" (Tab Bảng), "Không có dữ liệu" (others).
Error state: show datasource error message, "Làm mới" button.

### Calendar implementation

Month view: render a 7×6 grid. For each day cell, show events from `schedule/events` where `due_date = day`. Each event chip shows counterparty name + amount. Overdue events use red chip.

Week view: same 7-column grid but for one week (Mon–Sun or Sun–Sat per Vietnamese convention CN first).

Navigation updates `year` and `month` in parent state, triggering re-fetch.

---

## UX Reference

Screenshots in `hcw-page-survey/`:
- `debt-2026-05-13-bang.png` — Tab Bảng full layout.
- `debt-2026-05-13-dashboard.png` — Tab Dashboard full layout.
- `debt-2026-05-13-lich-cong-no.png` — Tab Lịch Công Nợ full layout.
