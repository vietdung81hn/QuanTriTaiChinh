# Feature 005: Report Template Engine

## Status

Draft structure for review. Do not implement until approved.

## Scope

Build a metadata-driven report system for global and tenant-specific reports.

## Requirements

- Report templates define layout, tabs, filters, visuals, datasets, permissions, and version.
- Dataset handlers are registered backend functions, not user-supplied SQL.
- Users can list and run only authorized reports.
- Tenant-specific reports do not leak across tenants.
- Frontend renderer supports standard visual types used by finance modules.

## Open Questions

- How much of MVP is hard-coded versus metadata-rendered?
- Will internal admin UI for report management be in MVP?
- What JSON schema validation library will be used?
