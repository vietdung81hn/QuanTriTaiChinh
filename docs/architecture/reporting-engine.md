# Reporting Engine

Reports are composed from:

- Report templates stored as JSONB metadata.
- Dataset handlers implemented in the backend.
- Filter definitions and validation schemas.
- Visual definitions such as KPI, chart, table, pivot, calendar, plan table, and scenario panel.

MVP may hard-code selected dashboards, but components should be shaped so they can later render metadata-driven reports.
