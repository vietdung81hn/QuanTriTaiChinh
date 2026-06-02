# Research: Report Template Engine

Decisions for the four open questions.

## 1. JSON Schema validation strategy

Extend the existing lightweight validator (`apps/api/app/reports/template_schema.py`) rather than introducing a JSON Schema library in MVP.

- Keep `REQUIRED_TEMPLATE_KEYS = {datasets, filters, visuals, layout}` for back-compat.
- When `report_type == "plan_table"`, validate the `grid` block with explicit Python checks + Pydantic models for `grid.rows[]` (kind discriminator, binding shape).
- Security validation is structural, not schema-only: each `bound` row's `handler_key` must exist in the registry, basic params must match the handler's `param_specs`, and advanced conditions must pass `compiler.validate` (whitelisted dimensions/operators/aggregates). This runs at template **save** and again at **run**.
- A formal JSON Schema document for the `plan_table` definition is published under `packages/contracts/` for the frontend and external consumers, but server-side enforcement uses the typed validator above. Revisit a JSON Schema library only if template shapes proliferate.

## 2. Template versioning and migration rules

- `report_templates.version` is an integer bumped on every definition change via the CRUD endpoints; the prior definition is not retained in MVP (no version history table). Seed/global templates carry the version from their source JSON.
- The `definition` is treated as forward-compatible: optional `report_type`/`grid` means older templates validate unchanged. New row kinds or binding fields must be additive and optional.
- No automated data migration of stored definitions in MVP. If a breaking definition change is ever required, it ships as an Alembic data migration that rewrites `definition` JSONB explicitly. `report_grid_cells` is keyed by `report_key` + `row_key`, so renaming a row key requires a corresponding cell-key migration (documented as an operator concern, not auto-handled).

## 3. Global → tenant template copying

- Out of scope for the MVP implementation phases. The data model already supports it (`scope`, nullable `tenant_id`), so the path is open without schema change.
- Intended future flow: an internal admin "Save as tenant copy" action clones a global template's `definition` into a new `report_templates` row with `scope='tenant'` and the selected `tenant_id`. Grid cells are tenant-scoped already, so a copy starts empty.
- Deferred because it adds admin UI and audit surface without being required to validate the core builder.

## 4. Admin workflow for report changes

- Global template create/update/delete is restricted to internal admins holding `admin.reports.manage`; tenant-scoped templates require `report_builder.edit` within the tenant context.
- All template mutations are CSRF-protected and audited via the existing audit hooks pattern (a new event for template create/update/delete, redacted, called at the mutation site — consistent with `app/audit/hooks.py`).
- Internal admins must have an explicit tenant context selected (existing `_get_tid` dependency) before creating or running tenant-scoped templates; cross-tenant access remains separately audited.
- Builder edits do not auto-publish destructive changes to live data: `bound` rows recompute live (no stored state to corrupt), and `report_grid_cells` are replaced range-scoped on save, so a definition change cannot silently delete manual data outside the edited range.
