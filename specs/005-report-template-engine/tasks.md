# Tasks: Report Template Engine (plan_table)

**Input**: Design documents from `/specs/005-report-template-engine/`

**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md` — approved.

**Status**: AWAITING APPROVAL. Do not start T001 until the user signs off on the spec artifacts (SDD gate).

**Tests**: Required for the advanced condition compiler (adversarial/injection), `report_grid_cells` RLS (two-tenant), the handler registry, the runner, and the frontend formula resolver — these are explicit validation requirements in `spec.md`.

## Format: `[ID] [P?] [Phase] Description`

- **[P]**: Can run in parallel (different files, no dependency within the phase).
- Mark `[x]` only when code is verified, not just written.
- Paths use the current repo structure: `apps/api`, `apps/web`, `packages/contracts`.

---

## Phase 1: Registry + ledger handler + basic mode + read-only runner

- [x] T001 Create `apps/api/app/reports/handlers/params.py` with `ParamType`, `ParamSpec`, `FilterDimension`, `AggregateFunc`, `PeriodRange` types
- [x] T002 Create `apps/api/app/reports/handlers/registry.py` with `HandlerSpec`, `REGISTRY`, `@register`, `get_handler`, `list_specs`
- [x] T003 Reuse existing shared SQL Server helper `apps/api/app/datasources/connection.py:get_sqlserver_conn`; pointed `forecast/routes.py:_get_conn` at it (no behavior change) and removed the duplicated local helper + now-unused imports
- [x] T004 Create `apps/api/app/reports/handlers/builtin_ledger.py` (`ledger.account_movement`) wrapping `financial/compute.py:fetch_actuals` over a multi-year period range
- [x] T005 Create `apps/api/app/reports/handlers/__init__.py` importing `builtin_ledger`; import it in `apps/api/app/main.py` startup (via `from app.reports import handlers as _report_handlers` to avoid shadowing the `app` local)
- [x] T006 Extend `apps/api/app/reports/template_schema.py` to validate `report_type=="plan_table"` grid rows and basic bindings (`handler_key in REGISTRY`, params vs `param_specs`); advanced mode explicitly rejected until Phase 4
- [x] T007 Add schemas in `apps/api/app/reports/schemas.py`: `HandlerSpecOut`, `ParamSpecOut`, `FilterDimensionOut`, `GridRowOut`, `ReportRunOut`
- [x] T008 Create `apps/api/app/reports/runner.py` `ReportRunnerService.run(...)` resolving bound (basic) rows only
- [x] T009 Add `GET /reports/handlers` and `GET /reports/{key}/run` to `apps/api/app/reports/routes.py` (declared before `/{report_id}`; gated `report_builder.view` / `_get_supp_tid`)
- [x] T010 Seed migration `apps/api/alembic/versions/0036_report_builder_permissions.py` (`report_builder.view`/`edit`, ON CONFLICT DO NOTHING) + `packages/contracts/report-definitions/plan_table_demo.json`
- [x] T011 Tests: registry + ledger wrapper + validator + runner basic path in `apps/api/tests/reports/` (17 new tests, 22 pass incl. report regression)

**Verify**: 22 tests pass (`tests/reports/`, `test_reports_contract`, `test_report_rls`, `test_report_permissions`); full app boots in the Docker image; migration head `0036` applied; `report_builder.view`/`edit` seeded; `GET /reports/handlers` reachable and auth-gated (401 unauthenticated). **Pending env**: live `GET /reports/{key}/run` cross-check against the tenant SQL Server via `mcp__mssql__execute_sql` (needs the demo template loaded into `qtct` + a configured MATECH MOBILE datasource + an authenticated session).

---

## Phase 2: Manual + formula cells

- [x] T012 Add `ReportGridCell` model in `apps/api/app/reports/models.py`
- [x] T013 Migration `apps/api/alembic/versions/0037_report_grid_cells.py` (table + unique + index + RLS ENABLE/FORCE/USING/WITH CHECK verbatim from 0009/0010); added to conftest `TRUNCATE_TABLES`
- [x] T014 `GridCellUpsert`/`GridSaveRequest`/`GridCellOut` schemas; `GET`/`PUT /reports/{key}/grid` (CSRF) + `ReportGridService` (range-scoped replace, `report_builder.edit`) in `grid_service.py`
- [x] T015 Runner merges saved manual values + returns per-cell formulas (`cell_formulas`) + row-level formula strings
- [x] T016 Frontend `apps/web/src/pages/reports/api.ts` (`listReports`, `listHandlers`, `fetchReportRun`, `fetch/saveGrid`) + `reportTypes.ts`
- [x] T017 Frontend `components/useReportGridEvaluator.ts` reusing `formula.ts` (1 value sub-column/period; absolute A1 for manual cells, column-relative for formula rows)
- [x] T018 Frontend `components/ReportGrid.tsx` + `ReportRunnerPage.tsx` + route `/bao-cao` + nav entry
- [x] T019 Tests: RLS two-tenant + WITH CHECK + fail-closed on `report_grid_cells` (backend, 3 tests) + runner-merge test + resolver tests (frontend, 5 tests)

**Verify**: 24 backend tests pass (incl. grid RLS) + 5 frontend resolver tests + `tsc --noEmit` clean; migration head `0037` applied; **E2E**: `PUT /reports/plan_table_demo/grid` (manual `adjust`=1,000,000 + cell formula `=A1*2`) → `GET /run` returns merged manual cells alongside live bound `rev_511` and the `net_rev` formula string; second tenant cannot read cells (RLS test).

---

## Phase 3: Template builder UI (basic mode)

- [x] T020 Template CRUD endpoints `POST/PUT/DELETE /reports[/{id}]` (CSRF, `report_builder.edit`, definition validated) + audit events
- [x] T021 Frontend `ReportBuilderPage.tsx` + `ReportsListPage.tsx` + route/nav registration
- [x] T022 Frontend `components/RowBindingPanel.tsx` (RowConfigPanel pattern; pick kind)
- [x] T023 Frontend `components/BasicParamForm.tsx` reusing `financial/api.ts:searchAccounts` / `fetchExpenseItemTree`
- [x] T024 Frontend `components/FormulaRowEditor.tsx` (row-ref + operator buttons, A1 refs)

**Verify**: build → save → run matches Phase 1 numbers; saving an unknown `handler_key` is rejected (negative test).

---

## Phase 4: Advanced condition builder + compiler (security-critical)

- [x] T025 Create `apps/api/app/reports/handlers/compiler.py` (`validate`, `compile` → whitelisted identifiers + `?` placeholders)
- [x] T026 Wire advanced mode into runner + extend `template_schema` to run `compiler.validate` on save
- [x] T027 Frontend `components/AdvancedConditionBuilder.tsx` (AND/OR over handler dimensions; aggregate picker; emits JSON)
- [x] T028 Adversarial tests: injection in values, unknown dimension, illegal operator/aggregate → all rejected or safely parameterized

**Verify**: adversarial tests pass; legitimate AND/OR produces correct numbers cross-checked via `mcp__mssql__execute_sql`; emitted SQL uses only `?` placeholders.

---

## Phase 5: Additional handlers

- [x] T029 [P] `builtin_listitem.py` wrapping `forecast/datasets.py:get_actuals_by_list_item_ids`
- [x] T030 [P] Additional cashflow handler(s); exclude PG-only debt schedule functions
- [x] T031 [P] Per-handler tests cross-checking `/run` against the source module endpoint for the same filters

**Verify**: each handler's `/run` matches its existing module endpoint for identical filters.

---

## Phase 6: Polish

- [x] T032 Wire `report_builder.*` into RBAC seeding/UI
- [x] T033 [P] (Optional) Seed existing grids as starter templates (out-of-scope content; mechanism only)
- [x] T034 [P] Update `specs/005-report-template-engine/quickstart.md` QA checklist

**Verify**: run the quickstart QA checklist end-to-end.
