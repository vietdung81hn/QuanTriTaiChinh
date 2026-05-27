# Data Model: Report Template Engine

Persisted entities:

- `Dataset`
- `ReportTemplate`
- `ReportPermission`

Important fields:

- `scope`: global or tenant.
- `definition`: JSONB report definition.
- `required_permission`.
- `version`.
- `is_active`.
