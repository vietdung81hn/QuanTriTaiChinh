# Implementation Plan: Cashflow Dashboard MVP

## Dependency

Feature 000 (Product Foundation) must be complete before starting any task here.

---

## Backend

### Module structure

```
apps/api/app/cashflow/
  __init__.py
  schemas.py       # Pydantic response models (see data-model.md)
  datasets.py      # SQL Server query functions via pyodbc
  routes.py        # FastAPI router mounted at /cashflow and /funds
```

Register in `apps/api/app/main.py`:
```python
from app.cashflow.routes import router as cashflow_router
app.include_router(cashflow_router, prefix="/cashflow")
```

Funds endpoints are in the same module but mounted under `/funds`:
```python
app.include_router(funds_router, prefix="/funds")
```

### Permission

`cashflow.view` already exists in `apps/api/app/devtools/seed_foundation.py`. No changes needed.

### Base query helper

`datasets.py` exposes a `_build_cashflow_base(filters: CashflowFilter) -> tuple[str, list]` helper that returns the parameterized UNION SQL and the bound parameters. All dataset functions call this helper to avoid duplicating the UNION logic.

### Datasets in `datasets.py`

All functions accept `conn: pyodbc.Connection` (from the tenant datasource) and typed filter arguments.

**`get_cashflow_summary(conn, filters) → CashflowSummary`**
- Wraps the UNION base in a single SELECT that aggregates inflow vs outflow.
- Returns `CashflowSummary` (total_inflow, total_outflow, net_cashflow).

**`get_cashflow_transactions(conn, filters) → CashflowTransactionPage`**
- Fetches paginated rows from the UNION base.
- Applies keyword search (`q`) on JournalMemo and AccountObjectName.
- LEFT JOINs `CABAReasonType` for `category_name`, `BankAccount` for `fund_name`, `OrganizationUnit` for `group_name`.
- Maps `customer_name` / `supplier_name` from `AccountObjectName` based on `flow_type`.
- Returns total count via COUNT(*) over subquery, then paged rows.

**`get_cashflow_by_day(conn, year, month) → list[CashflowByDayPoint]`**
- Groups UNION base by `CAST(RefDate AS DATE)`.
- Applies year/month filters.
- Returns sorted ascending by date.

**`get_cashflow_by_month(conn, year) → list[CashflowByMonthPoint]`**
- Groups UNION base by `YEAR(RefDate), MONTH(RefDate)`.
- Returns 12 entries (months with no data return 0 amounts — filled in Python).
- Computes `net_cashflow = inflow - outflow` in Python.

**`get_inflow_structure(conn, year, month) → list[CashflowStructureSlice]`**
- Filters `type_indicator = 0` (inflow).
- Groups by `ReasonTypeName` (NULL → 'Không phân loại').
- Computes `ratio` in Python.

**`get_outflow_structure(conn, year, month) → list[CashflowStructureSlice]`**
- Same as above but `type_indicator = 1` (outflow).

**`get_top_customers(conn, year, month, limit=10) → list[CashflowTopCounterparty]`**
- Filters `type_indicator = 0`, groups by `AccountObjectID, AccountObjectName`, TOP `limit`.
- Computes `ratio` in Python.

**`get_top_suppliers(conn, year, month, limit=10) → list[CashflowTopCounterparty]`**
- Same as above but `type_indicator = 1`.

**`get_category_pivot(conn, year) → CashflowCategoryPivot`**
- Groups UNION base by `type_indicator, ReasonTypeName, MONTH(RefDate)`.
- Python pivots into `CashflowCategoryPivotRow.monthly` dict.
- Computes `grand_total`, `net_by_month`, `grand_net`.

**`get_fund_balances(conn, as_of_date) → FundBalanceSummary`**
- Queries `GeneralLedger` WHERE AccountNumber LIKE '111%' OR '112%'.
- Full history accumulation: `SUM(DebitAmount - CreditAmount)` as of `as_of_date`.
- LEFT JOINs `BankAccount` for names.
- Computes `total_balance` and per-fund `ratio` in Python.
- Returns `FundBalanceSummary`.

**`get_fund_balance_structure(conn, as_of_date) → list[FundBalanceStructureSlice]`**
- Calls `get_fund_balances` and maps to `FundBalanceStructureSlice` list.
- Convenience endpoint; frontend can also derive this from `FundBalanceSummary.funds`.

**`get_fund_history(conn, bank_account_id, year, month) → list[FundHistoryPoint]`**
- Queries `GeneralLedger` for the specified fund (or all if `bank_account_id=None`).
- Groups by `CAST(RefDate AS DATE)`.
- Returns daily inflow/outflow sorted ascending.

### Category and Fund lookup helpers

**`get_categories(conn) → list[CashflowCategory]`**
- SELECT from `CABAReasonType`. Used to populate filter dropdowns.

**`get_funds(conn) → list[CashflowFund]`**
- SELECT from `BankAccount` WHERE active + a static entry `{fund_id: 'cash', fund_name: 'Tiền mặt'}`.

### API endpoints in `routes.py`

All endpoints:
1. Require `get_current_user` dependency.
2. Check user has `cashflow.view` permission via `RbacService`.
3. Get tenant datasource via `DatasourceService`.
4. Fire `audit_hooks.cashflow_report_viewed` after successful data fetch.
5. Return 502 with `datasource_connection_failed` on SQL Server connection error.

```
GET /cashflow/transactions
    ?q= &type= &category_id= &fund_id= &year= &month=
    &date_from= &date_to= &group= &created_by=
    &page= &page_size=

GET /cashflow/summary
    (same filters as transactions, no pagination)

GET /cashflow/by-day
    ?year= &month=

GET /cashflow/by-month
    ?year=

GET /cashflow/inflow-structure
    ?year= &month=

GET /cashflow/outflow-structure
    ?year= &month=

GET /cashflow/top-customers
    ?year= &month= &limit=10

GET /cashflow/top-suppliers
    ?year= &month= &limit=10

GET /cashflow/category-pivot
    ?year=

GET /cashflow/categories
    (no params — returns category dropdown list)

GET /funds/balances
    ?as_of_date=

GET /funds/balance-structure
    ?as_of_date=

GET /funds/history
    ?fund_id= &year= &month=

GET /cashflow/funds
    (no params — returns fund dropdown list)
```

### Tests

File: `apps/api/tests/test_cashflow_datasets.py`

Mock `pyodbc.connect` with fixture rows. Test:
- `get_cashflow_summary`: `total_inflow = SUM(CA inflows + BA inflows)`, `net_cashflow = inflow - outflow`.
- `get_cashflow_transactions`: pagination returns `page_size` rows; `total` is full count; `type=inflow` filter excludes outflow rows.
- `get_cashflow_by_day`: results sorted by date; missing days not padded (sparse list).
- `get_cashflow_by_month`: all 12 months present (zero-filled in Python); `net_cashflow` = inflow − outflow.
- `get_inflow_structure`: `SUM(ratio)` = 1.0; NULL category maps to 'Không phân loại'.
- `get_category_pivot`: `grand_net` = SUM inflow rows grand_total − SUM outflow rows grand_total.
- `get_fund_balances`: `total_balance` = SUM of all fund balances; `SUM(ratio)` = 1.0.

---

## Frontend

### File structure

```
apps/web/src/pages/cashflow/
  CashflowPage.tsx
  tabs/
    CashflowTableTab.tsx
    CashflowDashboardTab.tsx
    FundBalanceTab.tsx
  components/
    CashflowFilterBar.tsx
    CashflowSummaryKpi.tsx
    CashflowTable.tsx
    CashflowDailyChart.tsx
    CashflowMonthlyChart.tsx
    CashflowStructureChart.tsx      # reused for inflow + outflow
    CashflowTopChart.tsx            # reused for customers + suppliers
    CashflowPivotTable.tsx
    FundBalanceHero.tsx
    FundBalanceTable.tsx
    FundBalancePie.tsx
    FundHistoryChart.tsx
```

### Routing

Add `/cashflow` route in `apps/web/src/App.tsx` (lazy-loaded).

The sidebar entry "Quản Trị Dòng Tiền" already exists in the KINH DOANH section. Link it to `/cashflow` in `AppShell.tsx`.

### State management

`CashflowPage.tsx` owns shared filter state:
```typescript
{
  q, type, category_id, fund_id,
  year, month, date_from, date_to,
  group, created_by, page, page_size
}
```

Passes filter state to each tab via props. On tab switch, the tab re-fetches with current filter state.

`FundBalanceTab.tsx` owns its own `as_of_date` state (defaults to today).

### Component descriptions

**`CashflowFilterBar.tsx`**
- 10 filter fields matching HCW layout exactly.
- Category dropdown populated from `GET /cashflow/categories`.
- Fund dropdown populated from `GET /cashflow/funds`.
- "Làm mới" button triggers re-fetch.
- Calls `onFilterChange` prop on any field change.

**`CashflowSummaryKpi.tsx`**
- 3 KPI cards: Tổng dòng thu (green up-arrow) | Tổng dòng chi (red up-arrow) | Dòng tiền thuần (blue scales).
- Data from `GET /cashflow/summary`.
- Loading skeleton; zero state shows 0 đ.

**`CashflowTable.tsx`**
- 13 data columns + checkbox column.
- Loading skeleton rows.
- Empty state: "Chưa có giao dịch nào".
- Pagination controls.
- Amount column right-aligned, formatted with `Intl.NumberFormat('vi-VN')`.

**`CashflowDailyChart.tsx`**
- Recharts `BarChart` with two `Bar` series (inflow=green, outflow=red).
- X-axis: date labels (day/month).
- Y-axis: abbreviated VND (e.g., 2.0B, 18.0B).
- Data from `GET /cashflow/by-day`.

**`CashflowMonthlyChart.tsx`**
- Recharts `ComposedChart`: two `Bar` (inflow, outflow) + one `Line` (net_cashflow).
- X-axis: T1–T12 labels.
- Data from `GET /cashflow/by-month`.

**`CashflowStructureChart.tsx`** (reused for inflow + outflow)
- Recharts `PieChart` / `RadialBar` or `Pie` with `innerRadius` for donut effect.
- Legend with category name + amount.
- Empty state: "Không có dữ liệu".
- Props: `title`, `data: CashflowStructureSlice[]`.

**`CashflowTopChart.tsx`** (reused for customers + suppliers)
- Recharts `BarChart` with `layout="vertical"` for horizontal bar.
- Sorted descending. Top 10 entries.
- Props: `title`, `data: CashflowTopCounterparty[]`.

**`CashflowPivotTable.tsx`**
- HTML table with sticky header row (months T1–T12 + Grand Total).
- Row groups: DÒNG THU (green header), DÒNG CHI (red header), DÒNG TIỀN THUẦN (footer).
- Data from `GET /cashflow/category-pivot`.

**`FundBalanceHero.tsx`**
- Full-width green gradient banner.
- Left: money bag icon + "TỔNG SỐ DƯ CUỐI KỲ" label + large VND amount.
- Right: "Số dư quỹ hiện tại" label.

**`FundBalanceTable.tsx`**
- Columns: # | Tên quỹ | Số dư cuối kỳ (hiện tại) + inline progress bar.
- Progress bar width = `ratio * 100%`.
- Data from `GET /funds/balances`.

**`FundBalancePie.tsx`**
- Recharts `PieChart`.
- Legend lists all fund names.
- Data derived from `FundBalanceSummary.funds`.

**`FundHistoryChart.tsx`**
- Recharts `AreaChart` or `LineChart`.
- Two series: Vào (inflow, green) and Ra (outflow, red).
- X-axis: dates.
- Data from `GET /funds/history`.

### 4 UI states for every data fetch

```
loading   → skeleton (table rows / chart placeholder)
success   → render component with data
empty     → empty state message component
error     → error message + "Làm mới" button
```

---

## UX Reference

Screenshots in `hcw-page-survey/`:
- `resurvey-2026-05-13-bang-giao-dich-loaded.png` — Tab Bảng Giao Dịch (empty state after loaded).
- `resurvey-2026-05-13-dashboard-phan-tich-loaded.png` — Tab Dashboard Phân Tích with data.
- `resurvey-2026-05-13-so-du-quy-loaded.png` — Tab Số Dư Quỹ Hiện Tại with data.
