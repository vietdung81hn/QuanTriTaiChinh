# Feature 003: Forecast Cashflow

## Status

Draft structure for review. Do not implement until approved.

## Scope

Build forecast cashflow views:

- `Kế Hoạch`
- `Dashboard`

## Requirements

- Forecast plan is SaaS management data, not accounting SQL Server writeback.
- Actual values compare against read-only cashflow datasets.
- Plan table supports 12 months and annual total.
- Dashboard shows planned versus actual inflow, outflow, net cashflow, completion, and structure charts.

## Open Questions

- MVP plan data source: internal configuration, tenant admin input, Excel import, or seeded demo data?
- Are save/delete/balance actions enabled or disabled in MVP?
