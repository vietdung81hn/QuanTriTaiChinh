# ADR-0003: Report Template JSONB

Status: proposed

Decision: store report definitions in PostgreSQL JSONB with versioning, scope, required permission, layout, filters, visuals, and dataset references.

Rationale: global and tenant-specific reports can be managed without code deployment when they use existing dataset handlers.
