# Implementation Plan: Report Template Engine (plan_table)

**Prerequisites**: `spec.md` and `data-model.md` approved. Implementation is gated on that approval (SDD).

Scope here is the `plan_table` (grid) report type only. The two existing finance grids are not migrated. Reuses `apps/web/src/pages/forecast/formula.ts` and wraps existing dataset query functions.

## Backend

### Dataset handler registry — `apps/api/app/reports/handlers/`

- `registry.py` — `HandlerSpec` dataclass, module-level `REGISTRY: dict[str, HandlerSpec]`, `@register` decorator, `get_handler` / `list_specs`.
- `params.py` — declarative `ParamSpec` / `ParamType` / `FilterDimension` / `AggregateFunc`.
- `compiler.py` — compiles the advanced condition tree (JSON) → parameterized SQL using only whitelisted identifiers and `?` placeholders. Provides `validate(spec, conditions)` and `compile(spec, conditions) -> (sql_where, params, measure_sql)`.
- `builtin_ledger.py` — first handler `ledger.account_movement`, wraps `financial/compute.py:fetch_actuals` (unchanged) by looping years across the period range.
- `builtin_listitem.py` — wraps `forecast/datasets.py:get_actuals_by_list_item_ids`.
- `__init__.py` — imports the `builtin_*` modules so `@register` runs. `apps/api/app/main.py` imports `app.reports.handlers` once at startup.

### Runner — `apps/api/app/reports/runner.py`

`ReportRunnerService.run(template, period_range, tenant)`: authorize (`can_view`) → load `report_grid_cells` for the range → open one SQL Server connection (shared util) → for each `bound` row call its handler (basic: validate + `fn`; advanced: `compiler.compile` + execute) → merge bound (live) + manual cells → return formula strings for FE evaluation → assemble `ReportRunOut`.

### Endpoints — `apps/api/app/reports/routes.py` (prefix `/reports`)

- `GET /reports/handlers` — serialized handler specs (gated `report_builder.view`).
- `GET /reports/{key}/run?start_year&start_month&end_year&end_month[&tenant_id]` — run a template (mirrors `forecast/routes.py:get_forecast_plan`, including `_get_tid`).
- `GET /reports/{key}/grid` and `PUT /reports/{key}/grid` — load/save manual + formula cells (CSRF).
- `POST/PUT/DELETE /reports[/{id}]` — template CRUD (CSRF, `admin.reports.manage` for global; validated by `template_schema`).

### Shared + validator

- Extract `_get_conn` from `forecast/routes.py` to `apps/api/app/datasources/connection.py` (forecast keeps working).
- Extend `template_schema.py`: when `report_type == "plan_table"`, validate `grid.rows`; each `bound` row asserts `handler_key in REGISTRY`, basic validates params vs `param_specs`, advanced runs `compiler.validate`. **Template save is the first security gate.**

## Frontend — `apps/web/src/pages/reports/`

- `api.ts` (mirror `forecast/api.ts` + `toQuery`): `listHandlers`, `fetchReportRun`, `fetch/saveGrid`, template CRUD.
- `ReportsListPage.tsx`, `ReportRunnerPage.tsx` (grid like `ForecastPlanTab`), `ReportBuilderPage.tsx`.
- `components/`: `ReportGrid.tsx`, `useReportGridEvaluator.ts` (resolver for `formula.ts`; one value sub-column per period — no engine change), `RowBindingPanel.tsx` (RowConfigPanel pattern), `BasicParamForm.tsx` (reuse `financial/api.ts:searchAccounts` / `fetchExpenseItemTree`), `AdvancedConditionBuilder.tsx` (emits condition JSON, never SQL), `FormulaRowEditor.tsx`.
- Register a route + nav entry like forecast/financial.

## Migrations (head: 0035)

- `0036_report_builder_permissions` — seed `report_builder.view` / `report_builder.edit` (pattern from 0006, `ON CONFLICT DO NOTHING`).
- `0037_report_grid_cells` — new tenant-scoped table + model `ReportGridCell` + RLS (verbatim from 0009/0010).
- `0038_seed_report_datasets` (optional, later) — seed `datasets` matching REGISTRY keys + an example `plan_table` JSON under `packages/contracts/report-definitions/`.

## Phasing (gated on approval)

- **Phase 0** (this set of artifacts) — finalize spec for approval. **Blocking.**
- **Phase 1** — registry + ledger handler + basic mode + read-only runner; `GET /reports/handlers` + `GET /reports/{key}/run`; validator for plan_table+basic; seed one template.
- **Phase 2** — `0037` + manual/formula cells; `GET/PUT /reports/{key}/grid`; `ReportRunnerPage` + `ReportGrid` + `useReportGridEvaluator` reusing `formula.ts`.
- **Phase 3** — builder UI (basic): `ReportBuilderPage` + `RowBindingPanel` + `BasicParamForm` + `FormulaRowEditor`; template CRUD.
- **Phase 4** — advanced condition builder + `compiler.py` (security-critical; adversarial tests are the release gate).
- **Phase 5** — additional handlers (listitem, cashflow; PG-only debt functions excluded).
- **Phase 6** — RBAC wiring, optional starter templates, quickstart QA.

## Key risks

1. Advanced condition compiler safety (highest) — whitelist identifiers, fixed operators, bound placeholders; validate at save and run; adversarial tests gate Phase 4.
2. RLS on `report_grid_cells` — copy 0009/0010 verbatim; two-tenant test in Phase 2.
3. Formula reuse across a 1-sub-column grid — resolver owns the mapping; `formula.ts` unchanged; add resolver tests.
4. Definition back-compat — `report_type`/`grid` optional; extra validation only when present.
