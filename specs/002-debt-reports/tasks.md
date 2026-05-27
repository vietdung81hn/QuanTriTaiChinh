# Tasks: Debt Reports

**Input**: Design documents in `specs/002-debt-reports/`.

**Prerequisites**:
- Feature 000 (Product Foundation) — complete.
- Feature 001 (Cashflow Dashboard MVP) — must be approved before starting any task here.

**Status**: Approved. Feature 001 complete. Implementation in progress.

**Tests**: Required for dataset correctness (opening balance, remaining calc, period calc, overdue status, pagination, weight sum) because these are financial figures that must match HCW reference values.

**Organization**: Tasks are grouped by phase. [P] = can run in parallel with other [P] tasks in the same phase.

---

## Phase 1 — Backend scaffold and permission (no SQL yet)

- [x] T001 Add `debt.view` permission to `apps/api/app/devtools/seed_foundation.py` alongside existing permissions
- [x] T002 [P] Create `apps/api/app/debt/__init__.py`, `schemas.py`, `datasets.py`, `routes.py` as empty stubs
- [x] T003 [P] Define all Pydantic models in `schemas.py` per `data-model.md` (`DebtItem`, `DebtItemPage`, `DebtSummary`, `DebtDashboard`, `DebtByCustomer`, `DebtScheduleKpi`, `DebtScheduleEvent`); `DebtItem` includes `collection_month`, `manual_paid`, `row_key` for supplemental data
- [x] T003a Create `packages/contracts/report-definitions/debt_report.json` with `supplemental_fields` declaring `collection_month` (month) and `manual_paid` (currency), both `scope="row"`, `affects_calculation=false`
- [x] T004 Register `/debt` router in `apps/api/app/main.py` with all 6 endpoints returning `501 Not Implemented` stubs
- [x] T005 Verify: `GET /debt/summary` returns 501; `from app.debt import routes` has no import errors; `python -m ruff check app/` passes

## Phase 2 — Backend datasets

- [x] T006 Implement `get_debt_summary(conn, filter) → DebtSummary` in `datasets.py`
- [x] T007 Write pytest tests for `get_debt_summary`: total_receivable = SUM(131 debit - credit where remaining > 0), net_debt = receivable - payable
- [x] T008 Implement `get_debt_items(conn, filter, supp_map) → DebtItemPage` with pagination, status derivation (outstanding/paid/overdue), keyword search; supp_map passed from route handler (keeps datasets.py free of PostgreSQL); include `row_key = "{ref_id}|{account_object_id}"` in each item
- [x] T009 Write pytest tests for `get_debt_items`: pagination totals correct; debt_type filter returns only 131 or 331 rows; remaining = debit - credit (NOT affected by manual_paid); overdue when DueDate < today and remaining > 0; row with supplemental entry returns collection_month and manual_paid; row without returns None
- [x] T010 Implement `get_debt_dashboard(conn, year) → DebtDashboard` using full history accumulation
- [x] T011 Write pytest tests for `get_debt_dashboard`: closing = opening + incurred - collected; net_debt_closing = closing_receivable - closing_payable; closing_receivable == summary total_receivable for same year
- [x] T012 Implement `get_debt_by_customer(conn, year) → list[DebtByCustomer]` with overdue, overdue_ratio, weight
- [x] T013 Write pytest tests for `get_debt_by_customer`: SUM(closing_balance) == dashboard.closing_receivable; SUM(weight) == 1.0; overdue_ratio = 0 when closing_balance = 0
- [x] T014 Implement `get_schedule_kpi(conn, year, month, debt_type) → DebtScheduleKpi`
- [x] T015 Write pytest tests for `get_schedule_kpi`: overdue_count is a count (int), not a sum; expected_inflow only includes DueDate in requested month
- [x] T016 Implement `get_schedule_events(conn, year, month, week_start, debt_type) → list[DebtScheduleEvent]`
- [x] T017 Write pytest tests for `get_schedule_events`: month view returns only events in month; week view returns only events in 7-day window; is_overdue = True when DueDate < today

## Phase 3 — Backend routes and audit

- [x] T018 Implement all 6 route handlers in `routes.py`: permission check (`debt.view`), datasource connection, call dataset function, return response
- [x] T019 Add `debt_report_viewed` to `FOUNDATION_AUDIT_EVENTS` set in `audit/hooks.py`, add helper function, then call it in each route handler (same pattern as `cashflow_report_viewed`)
- [x] T020 Verify: `pytest apps/api/tests/test_debt_datasets.py` — all tests pass; `python -m ruff check app/` passes

## Phase 4 — Frontend scaffold

- [x] T021 Add sidebar entry "Công Nợ" in `AppShell.tsx` under KINH DOANH section below "Quản Trị Dòng Tiền"
- [x] T022 [P] Add `/debt` lazy route in `App.tsx`
- [x] T023 [P] Create `DebtPage.tsx` with tab navigation (Bảng | Dashboard | Lịch Công Nợ) and shared filter state
- [x] T024 [P] Create `DebtFilterBar.tsx` with all 9 filter fields matching HCW layout
- [x] T025 Verify: `/debt` route loads; tabs switch without errors; filter state updates on change

## Phase 5 — Tab Bảng

- [x] T026 Create `DebtSummaryCards.tsx` — 3 KPI cards (Tổng phải thu / Tổng phải trả / Công nợ ròng) from `GET /debt/summary`
- [x] T027 Create `DebtTableTab.tsx` — 17-column table, pagination controls, loading skeleton, empty state ("Chưa có công nợ nào"), error state with "Làm mới" button
- [x] T028 Wire `DebtTableTab` to `GET /debt/items` via React Query; connect filter state from `DebtPage`
- [x] T029 Verify: empty state renders when API returns `total: 0`; KPI cards show 0 in empty state; error state renders on 502; pagination advances to next page

## Phase 6 — Tab Dashboard

- [x] T030 Create `DebtDashboardKpiGrid.tsx` — 2 rows × 4 KPI cards from `GET /debt/dashboard`
- [x] T031 Create hero banner component — purple gradient, CÔNG NỢ RÒNG CUỐI KỲ, sub-text with phải thu / phải trả values
- [x] T032 Create `DebtByCustomerTable.tsx` — 9-column table from `GET /debt/by-customer`, overdue_ratio as percentage, weight as percentage, "Sau điều chỉnh" column shows `—`
- [x] T033 Assemble `DebtDashboardTab.tsx` — period banner, KPI grid, hero banner, by-customer table
- [x] T034 Verify: KPI grid shows 2 rows of 4 cards; hero banner value = closing_receivable - closing_payable; by-customer weight column sums to 100%

## Phase 7 — Tab Lịch Công Nợ

- [x] T035 Create `DebtScheduleKpi.tsx` — 4 KPI cards from `GET /debt/schedule/kpi` (overdue_count is integer, not currency)
- [x] T036 Create `DebtCalendar.tsx` — month grid (CN T2 T3 T4 T5 T6 T7, 5-6 rows), events placed by due_date, overdue events red chip
- [x] T037 Create `DebtWeekView.tsx` — 7-column week grid with same event chip style as month view
- [x] T038 Add month navigation (< / > arrows and "Hôm nay" button) updating year/month state in `DebtPage`
- [x] T039 Add segmented control Tháng | Tuần switching between `DebtCalendar` and `DebtWeekView`
- [x] T040 Add quick filter Tất cả | Phải thu | Phải trả passed to `GET /debt/schedule/events` and `GET /debt/schedule/kpi`
- [x] T041 Assemble `DebtScheduleTab.tsx` — KPI row, controls row, calendar/week view
- [x] T042 Verify: month view shows correct days for month; week view shows 7 days; Hôm nay navigates to current month; overdue events visually distinct; debt_type filter changes events

## Phase 8 — TypeScript and tests

- [x] T043 Add TypeScript interfaces for all 6 API response types in `apps/web/src/types/debt.ts`
- [x] T044 Verify: `npm run build` has zero TypeScript errors
- [x] T045 Write Vitest tests for `DebtSummaryCards`: renders 3 cards with correct labels; shows loading skeleton; shows "0 đ" in empty state
- [x] T046 Write Vitest tests for `DebtByCustomerTable`: renders correct column count; shows `—` in Sau điều chỉnh column; weight column is formatted as percentage
- [x] T047 Write Vitest tests for `DebtCalendar`: renders 7 header columns (CN–T7); places event on correct day cell; overdue event has red styling
- [x] T048 Verify: `npm test` — all Vitest tests pass (29 tests across 9 files)

## Phase 9 — Integration QA

- [ ] T049 Connect to test SQL Server; verify `GET /debt/summary` total_receivable = 77.669.145.565
- [ ] T050 Verify `GET /debt/dashboard?year=2026` opening_receivable = 36.628.701.720 and closing_receivable = 77.669.145.565
- [ ] T051 Verify `GET /debt/by-customer?year=2026` first row (IAP Apple - MATECH) closing_balance = 29.848.584.575
- [ ] T052 Verify empty state: filter by a customer with no debt → table shows "Chưa có công nợ nào", KPIs = 0
- [ ] T053 Verify error state: disconnect test datasource → Tab Bảng shows error message, not blank screen
- [ ] T054 Verify 4 UI states flow: loading → success → empty → error on Tab Bảng
- [ ] T055 Verify Lịch Công Nợ: navigate to a month with DueDate events → events appear on correct calendar cells
- [ ] T056 Verify week view: correct 7-day window shown, events in window visible
- [ ] T057 Verify debt_type filter: switch to "Phải thu" → Tổng phải trả card hidden or 0; switch to "Phải trả" → Tổng phải thu card hidden or 0
- [x] T058 Final: `pytest` 105 passed / `npm test` 29 passed — zero failures
