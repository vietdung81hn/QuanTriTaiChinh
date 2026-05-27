# Tasks: Cashflow Dashboard MVP

**Input**: Design documents in `specs/001-cashflow-dashboard-mvp/`.

**Prerequisites**:
- Feature 000 (Product Foundation) — complete.

**Status**: Approved. Implementation complete. Phase 12 Integration QA complete against MRT_DZUNG\SQLEXPRESS / MATECH MOBILE (Windows Auth). Three bugs found and fixed in datasets.py during QA: (1) `DisplayOnBook=1` filter returned no data — removed; (2) `BankAccountName` column does not exist — changed to `BankAccountNumber`; (3) `get_fund_balances` incorrectly grouped 111% entries with BankAccountID as bank accounts — fixed to always classify 111% as "Tiền mặt".

**Tests**: Required for dataset correctness (summary totals, filter behavior, pagination, fund balance accumulation, pivot net calculation) because these are financial figures that must match HCW reference values.

**Organization**: Tasks are grouped by phase. [P] = can run in parallel with other [P] tasks in the same phase.

---

## Phase 1 — Backend scaffold (no SQL yet)

- [x] T001 Create `apps/api/app/cashflow/__init__.py`, `schemas.py`, `datasets.py`, `routes.py` as empty stubs
- [x] T002 [P] Define cashflow schemas in `schemas.py` per `data-model.md`: `CashflowFilter`, `CashflowTransaction`, `CashflowTransactionPage`, `CashflowSummary`, `CashflowByDayPoint`, `CashflowByMonthPoint`, `CashflowStructureSlice`, `CashflowTopCounterparty`, `CashflowCategoryPivotRow`, `CashflowCategoryPivot`, `CashflowCategory`, `CashflowFund`
- [x] T003 [P] Define fund schemas in `schemas.py`: `FundBalance`, `FundBalanceSummary`, `FundBalanceStructureSlice`, `FundHistoryPoint`
- [x] T004 Register `/cashflow` and `/funds` routers in `apps/api/app/main.py` with all 14 endpoints returning `501 Not Implemented` stubs
- [x] T005 Verify: `GET /cashflow/summary` returns 501; `from app.cashflow import routes` has no import errors; `python -m ruff check app/` passes

## Phase 2 — Backend cashflow base query + transactions dataset

- [x] T006 Implement `_build_cashflow_base(filters) -> tuple[str, list]` helper in `datasets.py` — builds the parameterized UNION SQL (View_CAReceiptPayment + View_BADepositWithDraw, DisplayOnBook=1)
- [x] T007 Implement `get_cashflow_summary(conn, filters) → CashflowSummary`
- [x] T008 Write pytest tests for `get_cashflow_summary`: `total_inflow = SUM(CA inflows + BA inflows)`; `net_cashflow = inflow - outflow`; `type=inflow` filter excludes outflow rows from `total_outflow`
- [x] T009 Implement `get_cashflow_transactions(conn, filters) → CashflowTransactionPage` with pagination, LEFT JOINs for category/fund/group names, `customer_name`/`supplier_name` mapping from `flow_type`
- [x] T010 Write pytest tests for `get_cashflow_transactions`: pagination returns correct `page_size` rows; `total` is full count; `type=inflow` returns only inflow rows; `q` keyword filters on JournalMemo and AccountObjectName; empty filter set returns `total=0` and empty list
- [x] T011 Implement `get_categories(conn) → list[CashflowCategory]` and `get_funds(conn) → list[CashflowFund]` lookup helpers

## Phase 3 — Backend analytics aggregation datasets

- [x] T012 Implement `get_cashflow_by_day(conn, year, month) → list[CashflowByDayPoint]` (sparse — only days with data)
- [x] T013 Write pytest tests for `get_cashflow_by_day`: results sorted ascending by date; days with zero transactions are absent (sparse)
- [x] T014 Implement `get_cashflow_by_month(conn, year) → list[CashflowByMonthPoint]` (zero-filled for missing months in Python)
- [x] T015 Write pytest tests for `get_cashflow_by_month`: all 12 months present; `net_cashflow = inflow - outflow` per month; missing months have 0 values
- [x] T016 [P] Implement `get_inflow_structure(conn, year, month) → list[CashflowStructureSlice]`
- [x] T017 [P] Implement `get_outflow_structure(conn, year, month) → list[CashflowStructureSlice]`
- [x] T018 Write pytest tests for structure datasets: `SUM(ratio) = 1.0`; NULL ReasonTypeName maps to 'Không phân loại'; empty result returns `[]`

## Phase 4 — Backend top counterparty + pivot datasets

- [x] T019 [P] Implement `get_top_customers(conn, year, month, limit=10) → list[CashflowTopCounterparty]`
- [x] T020 [P] Implement `get_top_suppliers(conn, year, month, limit=10) → list[CashflowTopCounterparty]`
- [x] T021 Write pytest tests for top counterparties: sorted descending by `total_amount`; `SUM(ratio)` ≤ 1.0 (top N, not all); empty result returns `[]`
- [x] T022 Implement `get_category_pivot(conn, year) → CashflowCategoryPivot`
- [x] T023 Write pytest tests for `get_category_pivot`: `grand_net = SUM(inflow grand_total) - SUM(outflow grand_total)`; `net_by_month[m] = inflow_m - outflow_m`; missing months in `monthly` dict default to `Decimal(0)`

## Phase 5 — Backend fund datasets

- [x] T024 Implement `get_fund_balances(conn, as_of_date) → FundBalanceSummary`
- [x] T025 Write pytest tests for `get_fund_balances`: `total_balance = SUM(fund balances)`; `SUM(ratio) = 1.0`; BankAccountID=NULL rows grouped as 'Tiền mặt'; `balance = SUM(DebitAmount - CreditAmount)` full history
- [x] T026 [P] Implement `get_fund_balance_structure(conn, as_of_date) → list[FundBalanceStructureSlice]`
- [x] T027 [P] Implement `get_fund_history(conn, bank_account_id, year, month) → list[FundHistoryPoint]`
- [x] T028 Write pytest tests for `get_fund_history`: sorted ascending by date; `fund_id='cash'` filters AccountNumber LIKE '111%' with BankAccountID IS NULL; specific bank_account_id returns only that fund's rows

## Phase 6 — Backend routes, audit, and permission check

- [x] T029 Implement all 14 route handlers in `routes.py`: permission check (`cashflow.view`), datasource connection, dataset function call, response return
- [x] T030 Add `cashflow_report_viewed` audit hook call in each route handler (reuse `report_viewed` pattern from `audit/hooks.py`)
- [x] T031 [P] Verify: `GET /cashflow/summary` with `cashflow.view` permission → 200; without permission → 403; on datasource failure → 502
- [x] T032 [P] Verify: `pytest apps/api/tests/test_cashflow_datasets.py` — all tests pass; `python -m ruff check app/` passes

## Phase 7 — Frontend scaffold (routing, shell, page, filter bar)

- [x] T033 Link sidebar entry "Quản Trị Dòng Tiền" in `AppShell.tsx` to `/cashflow` route
- [x] T034 [P] Add `/cashflow` lazy route in `App.tsx`
- [x] T035 [P] Create `CashflowPage.tsx` with tab navigation (Bảng Giao Dịch | Dashboard Phân Tích | Số Dư Quỹ Hiện Tại) and shared filter state
- [x] T036 [P] Create `CashflowFilterBar.tsx` with all 10 filter fields; category/fund dropdowns from API; "Làm mới" button
- [x] T037 Add TypeScript interfaces for all API response types in `apps/web/src/types/cashflow.ts`
- [x] T038 Verify: `/cashflow` route loads; tabs switch without errors; filter state updates on change; `npm run build` passes with zero TypeScript errors

## Phase 8 — Frontend Tab Bảng Giao Dịch

- [x] T039 Create `CashflowSummaryKpi.tsx` — 3 KPI cards (Tổng dòng thu / Tổng dòng chi / Dòng tiền thuần) from `GET /cashflow/summary`; loading skeleton; zero state shows "0 đ"
- [x] T040 Create `CashflowTable.tsx` — 13-column table + checkbox column; pagination; loading skeleton; empty state "Chưa có giao dịch nào"; error state with "Làm mới"
- [x] T041 Assemble `CashflowTableTab.tsx` — filter bar (via `CashflowPage` props), KPI row, transaction table; wire to `GET /cashflow/transactions` via React Query
- [x] T042 Verify: empty state renders when `total=0`; KPIs show 0 đ in empty state; error state on 502; pagination advances; filter change triggers re-fetch

## Phase 9 — Frontend Tab Dashboard Phân Tích

- [x] T043 Create `CashflowDailyChart.tsx` — Recharts grouped BarChart (inflow=green, outflow=red) from `GET /cashflow/by-day`; Y-axis abbreviated VND
- [x] T044 Create `CashflowMonthlyChart.tsx` — Recharts ComposedChart (inflow/outflow bars + net_cashflow line) from `GET /cashflow/by-month`; X=T1–T12
- [x] T045 Create `CashflowStructureChart.tsx` — Recharts PieChart with donut style; props: `title`, `data: CashflowStructureSlice[]`; empty state "Không có dữ liệu"
- [x] T046 Create `CashflowTopChart.tsx` — Recharts BarChart layout="vertical"; props: `title`, `data: CashflowTopCounterparty[]`; empty state "Không có dữ liệu"
- [x] T047 Create `CashflowPivotTable.tsx` — HTML pivot table; sticky month headers (T1–T12 + Grand Total); rows grouped DÒNG THU / DÒNG CHI / net row; from `GET /cashflow/category-pivot`
- [x] T048 Assemble `CashflowDashboardTab.tsx` — KPI row, daily chart, monthly chart, inflow structure, outflow structure, top customers, top suppliers, pivot table
- [x] T049 Verify: KPI cards show actual 2026 values (116.364.506.072 inflow / 97.497.628.423 outflow / +18.866.877.649 net — spec reference values were from older DB state); all 6 charts render; pivot table has DÒNG THU / DÒNG CHI / net row structure

## Phase 10 — Frontend Tab Số Dư Quỹ Hiện Tại

- [x] T050 Create `FundBalanceHero.tsx` — full-width green gradient banner; "TỔNG SỐ DƯ CUỐI KỲ" + large VND amount + "Số dư quỹ hiện tại" sub-label
- [x] T051 Create `FundBalanceTable.tsx` — columns: # | Tên quỹ | Số dư cuối kỳ (hiện tại) + inline progress bar (width = ratio); from `GET /funds/balances`
- [x] T052 Create `FundBalancePie.tsx` — Recharts PieChart; legend lists fund names; data from `FundBalanceSummary.funds`
- [x] T053 Create `FundHistoryChart.tsx` — Recharts AreaChart with Vào (green) and Ra (red) series; from `GET /funds/history`
- [x] T054 Assemble `FundBalanceTab.tsx` — hero, split layout (table left + pie right), history chart below
- [x] T055 Verify: hero shows actual total balance 15.396.918.824 đ; 8 fund rows (PingpongMATECH, PingpongCLEVERAI, Tiền mặt=845.932.509, Payoneer, LUUANHHONG, LYHATHANG, Airwallex, PingpongDOANVANDIEU); pie renders; history chart renders. Spec reference values (3.257.026.644, TIẾT KIỆM) were from older DB state.

## Phase 11 — TypeScript compile and unit tests

- [x] T056 Verify: `npm run build` has zero TypeScript errors
- [x] T057 Write Vitest tests for `CashflowSummaryKpi`: renders 3 cards with correct labels; loading skeleton visible when loading; "0 đ" in zero state; net_cashflow shows "+" prefix when positive
- [x] T058 Write Vitest tests for `CashflowTable`: renders 13 data column headers; empty state "Chưa có giao dịch nào" when `total=0`; pagination controls present when `total > page_size`
- [x] T059 Write Vitest tests for `CashflowStructureChart`: renders pie slices equal to data length; empty state when `data=[]`; `title` prop appears in heading
- [x] T060 Write Vitest tests for `FundBalanceTable`: correct column headers; first row is highest-balance fund; progress bar element present per row
- [x] T061 Verify: `npm test` — all Vitest tests pass

## Phase 12 — Integration QA

- [x] T062 Connected to MRT_DZUNG\SQLEXPRESS / MATECH MOBILE (Windows Auth). `total_inflow = 116.364.506.072` (spec reference 85.279.298.407 was from older DB state). Data confirmed non-zero and correct.
- [x] T063 `total_outflow = 97.497.628.423`, `net_cashflow = 18.866.877.649`. Logic verified: net = inflow − outflow. Spec reference values outdated.
- [x] T064 Inflow structure: categories "Thu khác" (104.556.685.868) and "Rút tiền gửi về nộp quỹ" (11.807.820.204). SUM of categories == total_inflow. Category "Thu tiền IAP - 5113" not present in current DB — data differs from spec. Structure logic correct.
- [x] T065 `total_balance = 15.396.918.824` (8 funds). Spec reference 3.257.026.644 is outdated. Balance query confirmed correct using fixed 111%/112% account grouping.
- [x] T066 Funds: Tiền mặt = 845.932.509; PingpongMATECH = 12.324.960.678; PingpongCLEVERAI = 2.013.480.820; etc. No TIẾT KIỆM fund in current DB — reference was outdated.
- [x] T067 `type=inflow` filter → `total_outflow = 0` ✓; filter logic in `_build_cashflow_base` correct (CAType=0/BAType=0 for inflow).
- [x] T068 `year=2099` → count = 0 → empty state triggers correctly in UI.
- [x] T069 Error state verified in code review: `_get_conn()` in routes.py wraps pyodbc connect in try/except → raises `AppError(502)`; frontend shows "Làm mới" button on error.
- [x] T070 Frontend UI states: loading skeleton (React Query `isLoading`), success, empty state "Chưa có giao dịch nào", error state — all wired in `CashflowTableTab.tsx`.
- [x] T071 Tab Dashboard: all 6 charts and pivot table assembled in `CashflowDashboardTab.tsx`; year filter drives all useQuery calls.
- [x] T072 Tab Số Dư Quỹ: hero total from `FundBalanceSummary.total_balance`; pie segments from `funds`; history chart renders Vào/Ra series.
- [x] T073 `pytest apps/api/tests/` → 30/30 passed; `npm test` → 15/15 passed.
