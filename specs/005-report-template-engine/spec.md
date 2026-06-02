# Feature 005: Report Template Engine — Trình tạo Báo cáo theo mẫu

## Status

Draft refined for approval (2026-06-01). **Do not implement until approved.** Phase 0 (these spec artifacts) is the only pre-approval work; all code is gated on explicit sign-off.

## Scope

Build a metadata-driven **Report Template Builder**: a third reporting module that lets an internal admin define a report *template* as a grid of rows × periods, where each row either pulls data from the tenant's source database by condition, holds manually entered values, or computes an Excel-style formula over other rows. Users with permission then *run* a template to view planned/actual numbers per period.

This module is **separate** from and does **not** replace the two existing finance grids:

- Financial Analysis (`apps/api/app/financial/`) — keeps its `account_config` binding and `{Name}` formulas.
- Cashflow Forecast (`apps/api/app/forecast/`) — keeps its `list_item_id` binding and shared `formula.ts`.

The new builder reuses the shared frontend formula engine (`apps/web/src/pages/forecast/formula.ts`) and wraps existing dataset query functions; it introduces no new way for users to submit SQL.

## Background

The foundation (spec 000) already created the tables `report_templates`, `datasets` (with an unused `handler_key` column), `report_permissions`, plus `report_supplemental_data` (migration 0009). The `apps/api/app/reports/` module already has models, a catalog service, a scope-aware repository, a template-definition validator (`REQUIRED_TEMPLATE_KEYS = {datasets, filters, visuals, layout}`), and a JSON seed loader. This feature activates the `handler_key` concept with a real handler registry and adds a grid report type on top of the existing definition shape.

## Requirements

### Template definition

- A report template has a `definition` JSONB validated to contain the existing required keys (`datasets`, `filters`, `visuals`, `layout`). Backward compatibility with existing seed templates (e.g. `debt_report.json`) must be preserved.
- A new optional `report_type: "plan_table"` plus a `grid` block is validated **only when present**, so existing templates are unaffected.
- A `grid` defines `columns` (periods, monthly granularity) and `rows[]`. Each row has a stable `key`, a `label`, optional `format`, and a `kind`:
  - `group` — a header/section label with no data.
  - `bound` — pulls data from the source DB via a registered dataset handler, in `basic` or `advanced` mode.
  - `manual` — user-entered value per period.
  - `formula` — an Excel-style formula referencing other rows (cell refs A1, ranges, `SUM/IF/...`).

### Data binding — two modes (no raw SQL)

- **Basic mode**: the user picks one whitelisted dataset handler and fills its declared typed parameters (e.g. account-code pattern, debit/credit/net side, sign, expense-item filter, include-children). This mirrors the existing Financial `RowConfigPanel` UX, generalized.
- **Advanced mode**: the user composes an AND/OR tree of conditions over the handler's whitelisted filter dimensions (account number, object, warehouse, expense item, ref date) and selects an aggregate (`SUM`/`COUNT`/…).
- **Hard constraint (security non-negotiable from CLAUDE.md):** the platform never accepts or executes raw SQL from users. Every binding compiles to a parameterized query through a registered handler. Identifiers come only from a server-side whitelist (handler dimensions/aggregates keyed by name); all user values become bound placeholders.

### Manual entry and formulas

- A `manual` row stores a numeric value per (row, period) and persists across reloads.
- A `formula` row stores an Excel formula string; the value is evaluated on the frontend via the shared `formula.ts` against the rendered grid (same approach as Cashflow Forecast). A cached numeric result may be stored for export/AI consumption.
- `bound` rows are never persisted — they are recomputed live from the source DB on every run (mirroring the Forecast live-actuals pattern).

### Running a report

- A user may list and run only the templates they are authorized to view (scope-aware: global templates apply to all tenants; tenant templates to exactly one tenant).
- Running a `plan_table` resolves each `bound` row through its handler against the tenant's SQL Server, merges in saved `manual` values, returns `formula` strings for frontend evaluation, and returns a period-keyed cell matrix.
- Internal admins must have selected a tenant context before running tenant-scoped templates (existing `_get_tid` pattern).

### Permissions (RBAC)

- New permission keys: `report_builder.view` (list/run templates and read handler specs) and `report_builder.edit` (create/update/delete templates and save grid cells).
- Template management (create/update/delete) additionally respects the existing `admin.reports.manage` permission for global templates.
- All mutating endpoints are CSRF-protected (`verify_csrf`).

## Tenant Isolation

- The new `report_grid_cells` table is tenant-scoped and protected by PostgreSQL RLS (`ENABLE` + `FORCE ROW LEVEL SECURITY`, `USING`/`WITH CHECK` on `app.tenant_id`), consistent with migrations 0002–0010. The app role remains `NOSUPERUSER NOBYPASSRLS`, so the RLS policy is the authoritative guard.
- All tenant-scoped queries set `app.tenant_id` via `db/context.py` before execution. Source-DB access uses the per-tenant datasource resolved through `DatasourceRepository`.
- Source SQL Server remains read-only (enforced by customer-side account permissions).

## Non-goals

- Migrating or unifying the Financial Analysis or Cashflow Forecast modules. They stay as-is. (They *may* later be seeded as starter templates, but that is out of scope here.)
- Chart, pivot, calendar, KPI, and scenario renderers from the original spec 005 sketch. This feature delivers only the `plan_table` (grid) report type. Other visual types are deferred.
- A user-facing raw-SQL or query-language interface. Permanently excluded by the security constraint.
- Cross-tenant template copying UI (covered as a decision in `research.md`, not built in MVP phases here).

## Acceptance criteria

1. A registered dataset handler exposes a typed parameter schema and a whitelisted set of filter dimensions/aggregates, retrievable via `GET /reports/handlers`.
2. A `plan_table` template with a `bound` (basic) row returns period numbers that match a direct aggregate query over the same source table/account/period.
3. A `manual` cell value persists across reload and is visible only within the owning tenant (verified by a second-tenant RLS check).
4. A `formula` row referencing other rows evaluates correctly on the frontend and recomputes when underlying bound/manual data changes.
5. An `advanced` binding compiles to SQL using only bound placeholders for values and whitelisted identifiers; adversarial inputs (injection in values, unknown dimension, illegal operator/aggregate) are rejected at both save and run time.
6. Saving a template with an unknown `handler_key` or invalid binding params is rejected by the definition validator.
7. Existing report templates (`debt_report.json`) continue to load and validate unchanged.

## Open Questions (resolved in research.md)

- JSON Schema validation strategy → see `research.md`.
- Template versioning and migration rules → see `research.md`.
- Global → tenant template copying → see `research.md`.
- Admin workflow for report changes → see `research.md`.
