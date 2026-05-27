# Tasks: Forecast Cashflow

**Input**: Design documents in `specs/003-forecast-cashflow/`.

**Prerequisites**:

- Feature 000 (Product Foundation) — complete.
- Feature 001 (Cashflow Dashboard MVP) — complete.

**Status**: Implementation complete. Integration QA pending.

**Tests**: Required for dataset correctness (actuals aggregation by list_item_id, month grouping) and frontend plan computation (`computeDashboard`, `computeSumAmounts`).

**Organization**: Tasks are grouped by phase. [P] = can run in parallel with other [P] tasks in the same phase.

---

## Phase 1 — Database migration and models

- [x] T001 Create migration `0010_forecast_plan.py` — tables `forecast_plan_rows` and `forecast_plan_amounts` with RLS policies (tenant-scoped via `app.tenant_id`); check constraint `row_type IN ('data', 'sum')`; unique constraint on `(tenant_id, year, sort_order)`
- [x] T002 Define ORM models `ForecastPlanRow` and `ForecastPlanAmount` in `app/forecast/models.py`

## Phase 2 — Backend scaffold and schemas

- [x] T003 Create `app/forecast/__init__.py`, `schemas.py`, `datasets.py`, `routes.py` as stubs
- [x] T004 Define Pydantic schemas in `schemas.py`: `ListItemInfo`, `ForecastDataRowOut`, `ForecastSumRowOut`, `ForecastRowOut`, `ForecastPlanOut` (response); `ForecastDataRowIn`, `ForecastSumRowIn`, `ForecastRowIn`, `ForecastPlanSaveRequest` (request)
- [x] T005 Add `forecast.view` permission to `seed_foundation.py`
- [x] T006 Add `forecast_plan_saved` and `forecast_plan_deleted` audit events to `audit/hooks.py`
- [x] T007 Register `/forecast` router in `app/main.py`

## Phase 3 — Backend datasets (SQL Server)

- [x] T008 Implement `get_list_items(conn) → list[ListItemInfo]` — queries `ListItem` table ordered by `ListItemCode`
- [x] T009 Implement `get_actuals_by_list_item_ids(conn, year, list_item_ids) → dict[str, dict[int, Decimal]]` — UNION ALL across `CAReceipt/CAPayment/BADeposit/BAWithDraw` header + detail tables, grouped by `ListItemID` and month

## Phase 4 — Backend routes

- [x] T010 Implement `GET /forecast/list-items` — permission check, datasource connection, call `get_list_items`
- [x] T011 Implement `GET /forecast/plan` — reads `ForecastPlanRow` from PostgreSQL, fetches actuals from SQL Server for data rows with `list_item_id`, returns `ForecastPlanOut`
- [x] T012 Implement `PUT /forecast/plan` — delete-and-replace all rows for `(tenant, year)`, insert new rows + amounts, fetch actuals best-effort, call `forecast_plan_saved` audit hook, commit
- [x] T013 Implement `DELETE /forecast/plan` — delete all rows for `(tenant, year)`, call `forecast_plan_deleted` audit hook
- [x] T014 All 4 routes support `?tenant_id=` for internal admin via `_get_tid` dependency + `set_app_context`

## Phase 5 — Frontend scaffold

- [x] T015 Add TypeScript types in `apps/web/src/types/forecast.ts`: `ListItemInfo`, `ForecastDataRowOut`, `ForecastSumRowOut`, `ForecastRowOut`, `ForecastPlanOut`; frontend working types `DataRow`, `SumRow`, `ForecastRow`
- [x] T016 Create `pages/forecast/api.ts` — `fetchListItems`, `fetchForecastPlan`, `saveForecastPlan`, `deleteForecastPlan` using `apiFetch`
- [x] T017 Add sidebar link "Dự báo dòng tiền" at `/du-bao` in `AppShell.tsx`
- [x] T018 Add `/du-bao` lazy route for `ForecastPage` in `App.tsx`
- [x] T019 Create `ForecastPage.tsx` — tab bar (Kế Hoạch / Theo Dõi Thực Hiện), year selector, "Lũy kế đến" month selector (dashboard tab only), renders `ForecastPlanTab` or `ForecastDashboardTab`

## Phase 6 — Tab Kế Hoạch

- [x] T020 Create `ListItemDropdown.tsx` — portal dropdown with text search, renders `list_item_code – list_item_name`; closes on outside click or scroll
- [x] T021 Create `ForecastPlanTab.tsx` — editable spreadsheet table (12 months × KH/TT columns); toolbar with "+ Thêm dòng", "+ Thêm dòng SUM", "Lưu kế hoạch", "Xóa dữ liệu"; loads plan via React Query; loads list items via React Query
- [x] T022 Data rows: `ListItemDropdown` for category selection, editable amount inputs per month (KH), read-only actuals (TT) from API
- [x] T023 Sum rows: editable label input, Σ prefix, ⚙ config popup to include/exclude data rows via checkboxes; `computeSumAmounts` calculates KH and TT from range between previous sum row and this row
- [x] T024 `serverToRows` helper converts `ForecastPlanOut` to local `ForecastRow[]` (Decimal strings → numbers)
- [x] T025 Save handler serialises rows to `ForecastPlanSaveRequest` and calls `saveForecastPlan`; delete handler calls `deleteForecastPlan` with confirm dialog

## Phase 7 — Tab Theo Dõi Thực Hiện

- [x] T026 Create `forecastDashboard.ts` — `computeDashboard(rows, upToMonth)` pure function: detects inflow/outflow SUM rows by label containing "thu"/"chi" (diacritic-stripped); computes KPI totals, monthly points (inflowKh/Tt, outflowKh/Tt, netKh/Tt, cumNetKh/Tt), and category breakdown with completion rates
- [x] T027 Create `ForecastKpiCards.tsx` — 3-column KPI grid (Thu KH/TT/rate, Chi KH/TT/rate, Dòng tiền thuần KH/TT/rate); loading skeleton; "Lũy kế năm" or "Lũy kế T1–TX" label
- [x] T028 Create `ForecastMonthlyBarChart.tsx` — Recharts BarChart for inflow or outflow by month (mode prop); KH and TT bars
- [x] T029 Create `ForecastDonutChart.tsx` — Recharts PieChart donut; per-category KH vs TT breakdown; inflow/outflow color sets
- [x] T030 Create `ForecastCompletionChart.tsx` — completion rate per category (TT/KH ratio as bar chart)
- [x] T031 Create `ForecastComboChart.tsx` — ComposedChart with KH net and TT net bars + cumulative lines
- [x] T032 Create `ForecastDashboardTab.tsx` — loads plan via React Query, calls `computeDashboard`, renders KPI cards + 3 chart pairs; shows warning when inflow/outflow SUM rows cannot be detected; empty state when no plan exists for year

## Phase 8 — Tests

- [ ] T033 Write pytest tests for `get_actuals_by_list_item_ids`: month grouping correct; unknown list_item_id returns empty dict; year filter excludes prior-year rows
- [ ] T034 Write Vitest tests for `computeSumAmounts`: SUM includes data rows in range; excluded rows not counted; TT uses actuals field
- [ ] T035 Write Vitest tests for `computeDashboard`: detects "thu"/"chi" SUM rows by label; `inflowKh = SUM(amounts 1–upToMonth)` for inflow data rows; `netKh = inflowKh − outflowKh`; `cumNetKh` is running total across months
- [ ] T036 Write Vitest tests for `ForecastKpiCards`: renders 9 values (3 cards × KH/TT/rate); loading skeleton visible when `loading=true`
- [ ] T037 Verify: `npm run build` has zero TypeScript errors; `npm test` all Vitest tests pass

## Phase 9 — Integration QA

- [ ] T038 Connect to MATECH datasource; verify `GET /forecast/list-items` returns non-empty list with `list_item_code` and `list_item_name`
- [ ] T039 Create a plan for year 2026 with at least 2 data rows and 1 SUM row labelled "Tổng Thu"; save → verify `GET /forecast/plan` returns same rows with actuals populated
- [ ] T040 Verify Tab Theo Dõi Thực Hiện: KPI cards show non-zero KH values; charts render with data; warning message absent when "Thu"/"Chi" SUM rows detected
- [ ] T041 Verify `DELETE /forecast/plan` → `GET /forecast/plan` returns empty rows; UI shows "Chưa có dòng nào"
- [ ] T042 Verify `?tenant_id=` for internal admin: internal admin with explicit tenant_id gets correct plan; missing tenant_id → 400
- [ ] T043 Final: `pytest apps/api/tests/` — all tests pass; `npm test` — all Vitest tests pass
