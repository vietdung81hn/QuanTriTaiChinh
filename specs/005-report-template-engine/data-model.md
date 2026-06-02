# Data Model: Report Template Engine

## Existing entities reused (no schema change)

- `report_templates` — `id`, `tenant_id` (NULL = global), `key`, `name`, `scope` (`global`|`tenant`), `required_permission`, `definition` (JSONB), `version`, `is_active`. Stores the template definition, including the new optional `report_type`/`grid` block.
- `datasets` — `id`, `tenant_id`, `key`, `name`, `handler_key`, `scope`, `definition` (JSONB), `version`. The `handler_key` now maps to a registered handler (see Handler registry). Seeded so the builder can list available data sources.
- `report_permissions` — fine-grained per-template access (unchanged).
- `report_supplemental_data` (migration 0009) — left as-is for ad-hoc per-row/per-period augmentation of *existing* reports (e.g. debt notes). **Not** used for grid cells (see below).

## New entity: `report_grid_cells`

Stores manual values and formula strings for `plan_table` rows. Modeled directly on the proven `forecast_plan_amounts` precedent (per row × period numeric value + optional Excel formula + cached value).

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | |
| `tenant_id` | UUID FK → `tenants.id` ON DELETE CASCADE | RLS key |
| `report_key` | String(160) | matches `report_templates.key` |
| `row_key` | String(200) | matches a `grid.rows[].key` |
| `year` | Integer | |
| `month` | Integer | CHECK 1..12 |
| `value` | Numeric(18,2) default 0 | manual value, or cached formula result |
| `formula` | Text NULL | Excel formula string when the cell is a formula |
| `created_by` / `updated_by` | UUID | actor user ids |
| `created_at` / `updated_at` | timestamptz | TimestampMixin |

- `UniqueConstraint(tenant_id, report_key, row_key, year, month)`.
- Index `(tenant_id, report_key, year, month)` for range loads.
- Save is range-scoped replace (delete rows in the run's period range, insert new), exactly like the Forecast PUT.

### Why a new table, not `report_supplemental_data`

- `forecast_plan_amounts` is the exact shape we need: dense per-(row, period) numeric grid with optional formula and a cached value, supporting numeric aggregation and range replace-on-save.
- `report_supplemental_data` stores one opaque `data` JSONB blob per `(scope, period, row_key)` with no numeric or formula columns; it is designed to augment existing reports, not to back a dense editable grid. Overloading it would complicate the runner merge and lose typed numeric semantics.
- Cost is one migration; the payoff is clean RLS and typed columns.

### RLS (migration, copied verbatim from 0009/0010)

```sql
ALTER TABLE report_grid_cells ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_grid_cells FORCE ROW LEVEL SECURITY;
CREATE POLICY report_grid_cells_tenant_isolation ON report_grid_cells
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
```

## Template definition JSONB — `plan_table` grid block

The definition keeps `{datasets, filters, visuals, layout}` and adds optional `report_type` + `grid`:

```jsonc
{
  "report_type": "plan_table",
  "datasets": [...], "filters": [...], "visuals": [...], "layout": {...},
  "grid": {
    "columns": { "kind": "periods", "granularity": "month" },
    "rows": [
      { "kind": "group",  "key": "sec_rev", "label": "DOANH THU", "format": { "bold": true } },
      { "kind": "bound",  "key": "rev_511", "label": "Doanh thu",
        "binding": { "handler_key": "ledger.account_movement", "mode": "basic",
                     "params": { "account_code": "511", "side": "credit", "sign": 1, "include_children": true } } },
      { "kind": "bound",  "key": "rev_adv", "label": "DT theo điều kiện",
        "binding": { "handler_key": "ledger.account_movement", "mode": "advanced",
                     "conditions": { "op": "AND",
                       "conditions": [ { "dimension": "account_number", "operator": "like", "value": "511" } ],
                       "aggregate": "SUM", "measure_column": "credit" } } },
      { "kind": "manual",  "key": "adjust", "label": "Điều chỉnh tay" },
      { "kind": "formula", "key": "gross",  "label": "Lợi nhuận gộp", "formula": "=A2-A4" }
    ]
  }
}
```

- `columns` = periods (YYYYMM keys), monthly granularity in MVP.
- Row `kind`: `group` | `bound` | `manual` | `formula`.
- `format` reuses the Financial RowFormat shape (`bold`, `font_size`, `text_align`, `bg_color`).
- Formula cell references use the shared `formula.ts` A1 convention; the report grid has **one value sub-column per period** (vs Forecast's two), so the frontend resolver maps `col → period`, `row → grid row`.

## Handler registry types (in-code, not persisted)

Declared in `apps/api/app/reports/handlers/` and serialized to the frontend via `GET /reports/handlers`.

```text
HandlerSpec(frozen):
  key: str                      # == datasets.handler_key, e.g. "ledger.account_movement"
  name: str
  required_permission: str
  param_specs: list[ParamSpec]  # drives basic form + validation
  dimensions: list[FilterDimension]   # whitelist for advanced mode
  aggregates: list[AggregateFunc]
  source: Literal["sqlserver"]  # excludes PG-only functions (e.g. debt schedule)
  fn: Callable[[Conn, ResolvedParams, PeriodRange], dict[PeriodKey, Decimal]]

ParamSpec(key, label, type: ParamType, required, enum_values?, default?)
ParamType = STRING | ACCOUNT_PATTERN | ENUM | INT | BOOL | OBJECT_REF
FilterDimension(key, label, column, type, like_allowed)   # column = real whitelisted SQL column
AggregateFunc = SUM | COUNT | AVG | MIN | MAX
```

## Advanced condition tree (user-emitted JSON, never SQL)

```jsonc
{ "op": "AND",
  "conditions": [
    { "dimension": "account_number", "operator": "like|eq|in|between|gte|lte", "value": <typed> },
    { "op": "OR", "conditions": [ /* nested */ ] }
  ],
  "aggregate": "SUM",
  "measure_column": "credit" }
```

The compiler resolves `dimension`/`aggregate`/`measure_column` against the handler's whitelist (by name → real column), maps `operator` to a fixed SQL fragment, and binds every `value` as a `?` placeholder. The handler owns the FROM/JOIN/period grouping; the compiler only fills the WHERE tree and the aggregate measure.
