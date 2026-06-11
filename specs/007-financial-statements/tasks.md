# Tasks: Financial Statements

## Status

Draft. Do not implement until spec and plan are approved.

## Phase 0 - Discovery

- [x] T001 Capture `sp_helptext` for `Proc_GL_SelectPageNo_FRReportList`.
- [x] T002 Capture `sp_helptext` for `Proc_GL_SelectCount_FRReportList`.
- [x] T003 Capture `sp_helptext` for `Proc_GLR_CheckExistFrReportListByReportType`.
- [x] T004 Capture `sp_helptext` for `Proc_GL_CreateFRReportDetail`.
- [x] T005 Capture `sp_helptext` for `Proc_GL_CreateFRF01ReportDetail`.
- [x] T006 Document procedure parameters, result columns, and side effects in `research.md`.
- [x] T007 Confirm runtime report-type mapping for `B01a-DNN`, `B02-DNN`, `B03-DNN`, and `F01-DNN`. Saved catalog-code mapping remains unverified because `FRReportList` is empty in `KETOAN2026`.
- [x] T008 Confirm whether detail procedures run successfully under read-only SQL Server permissions. `ketoan_reader` on `MATECH MOBILE` has `db_datareader`, no writer/owner role, and now has explicit `EXECUTE` on approved report procedures. Docker API code path succeeds through `host.docker.internal\SQLEXPRESS` with SQL auth.
- [x] T008a Confirm user-approved Windows auth can execute catalog/detail procedures on `MATECH MOBILE` for local discovery/development. `MRT_DZUNG\ADMIN` executed the catalog procedures and both detail procedures successfully, but this is not a read-only production posture.

## Phase 1 - Backend Contract

- [x] T009 Add backend package `apps/api/app/financial_statements/`.
- [x] T010 Add schemas for catalog, request filters, report columns, report rows, source metadata, and error categories.
- [x] T011 Add service for tenant datasource resolution and report-code validation.
- [x] T012 Add SQL Server adapter that calls only approved read-only procedures/functions with bound parameters.
- [x] T013 Add catalog endpoint `GET /api/financial-statements/catalog`.
- [x] T014 Add report endpoint `GET /api/financial-statements/{report_code}`.
- [x] T015 Wire router in `apps/api/app/main.py`.
- [x] T016 Add backend fixtures for the four report shapes.
- [x] T017 Add backend tests for report-code validation and catalog filtering.
- [x] T018 Add backend tests for tenant datasource isolation.
- [x] T019 Add backend tests for secret redaction in errors/logs.
- [x] T020 Add backend tests for normalization of `B01a-DNN`.
- [x] T021 Add backend tests for normalization of `B02-DNN`.
- [x] T022 Add backend tests for normalization of `B03-DNN`.
- [x] T023 Add backend tests for normalization of `F01-DNN`.

## Phase 2 - Frontend

- [x] T024 Add route and sidebar entry for `Bao cao tai chinh` if approved by product navigation.
- [x] T025 Add `FinancialStatementsPage.tsx`.
- [x] T026 Add `FinancialStatementFilterBar.tsx`.
- [x] T027 Add compact four-tab strip matching the accounting screenshots.
- [x] T028 Add `FinancialStatementGrid.tsx` with stable column widths and horizontal scroll.
- [x] T029 Add report-specific column presets for `B01a-DNN`, `B02-DNN`, `B03-DNN`, and `F01-DNN`.
- [x] T030 Add Vietnamese amount formatting, including negative red parentheses.
- [x] T031 Add loading state for every tab.
- [x] T032 Add success-with-data state for every tab.
- [x] T033 Add success-empty state preserving table headers.
- [x] T034 Add report-local error state.
- [x] T035 Add frontend API client.
- [x] T036 Add frontend tests for tab rendering and active-tab switching.
- [x] T037 Add frontend tests for filter-triggered reload.
- [x] T038 Add frontend tests for grid columns by report type.
- [x] T039 Add frontend tests for negative amount formatting.
- [x] T040 Add frontend tests for loading, empty, and error states.
- [x] T040a Add derived `B01a-DNN` month-by-month tab that splits the selected date range into consecutive monthly report runs.
- [x] T040b Add derived `B02-DNN` and `B03-DNN` month-by-month tabs using the same monthly report runner and grid behavior as `B01a-DNN`.

## Phase 3 - QA

- [x] T041 Run backend test suite for financial statements.
- [x] T042 Run frontend test suite.
- [x] T043 Start local dev server.
- [ ] T044 Browser QA desktop for `B01a-DNN`.
- [ ] T045 Browser QA desktop for `B02-DNN`.
- [ ] T046 Browser QA desktop for `B03-DNN`.
- [ ] T047 Browser QA desktop for `F01-DNN`, including horizontal scroll.
- [ ] T048 Compare UI density, tab styling, and grid formatting against provided screenshots.
- [ ] T049 Verify no UI text overlap on desktop.
- [ ] T050 Verify no SQL Server secrets appear in browser network payloads or logs.

Phase 3 QA note (2026-06-02): backend tests, frontend tests, TypeScript check, production build, Docker API route, permission seed, and SQL Server datasource code path passed. Code/API checks confirm SQL Server secrets are not returned by the financial-statement endpoints. Browser screenshot/manual layout/network-log tasks T044-T050 remain pending because the browser connector server was unavailable in this session (`Failed to discover browser connector server`).

## Deferred

- [x] Export Excel/PDF. Excel uses a browser-generated `.xls` HTML table; PDF uses the browser print dialog.
- [x] Print-template matching.
- [ ] Drill-down to source vouchers.
- [ ] Saved per-user report preferences.
- [ ] Keyboard cell navigation.
- [ ] Report note editing.

Deferred note (2026-06-02): the report screen was returned to the pre-Deferred full-width report template while keeping Excel export and PDF/print actions. Source-voucher drill-down remains pending because the approved stored procedures return report rows but not stable source voucher keys. Implementing this requires an approved backend dataset handler; raw SQL or frontend SQL access is not allowed.
