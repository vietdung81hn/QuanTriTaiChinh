# Starter Report Templates

This folder is reserved for optional starter templates derived from existing grids.

The default seed path loads only JSON files directly under `report-definitions/`.
Call `seed_report_templates(..., include_starters=True)` to opt in to starter
templates for demo or onboarding environments.

Starter JSON files are still source-controlled seed definitions only. Runtime
templates and tenant customizations remain in PostgreSQL JSONB.
