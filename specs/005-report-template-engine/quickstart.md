# Quickstart: Report Template Engine

Use this checklist to verify the `plan_table` report template engine after
Phase 6. Keep customer SQL Server credentials out of logs and run source-DB
checks only through the backend/read-only datasource path.

## Backend Setup

1. Apply migrations through `0038_report_builder_rbac_wiring`.
2. Seed base report templates from `packages/contracts/report-definitions/`.
3. For demo/onboarding starter templates only, opt in explicitly:

   ```python
   seed_report_templates(db, report_definitions_dir, include_starters=True)
   ```

4. Confirm PostgreSQL has `report_builder.view` and `report_builder.edit`.
5. Confirm global `tenant_admin` has both `report_builder.*` permissions.
6. Confirm `report_grid_cells` has RLS enabled and forced.

## RBAC / UI

1. Log in as an internal admin and select a tenant context.
2. Open `Quản Lý Quyền`.
3. Verify `report_builder.view` and `report_builder.edit` are grouped under
   `Báo cáo theo mẫu`.
4. Verify the sidebar shows `Báo cáo theo mẫu` only to users with
   `report_builder.view`.
5. Verify the sidebar shows `Quản lý mẫu` only to users with
   `report_builder.edit` or `admin.reports.manage`.

## Handler Registry

1. Call `GET /reports/handlers`.
2. Confirm the response includes:
   - `ledger.account_movement`
   - `forecast.list_item_actuals`
   - `cashflow.monthly_summary`
3. Confirm unauthenticated access returns 401.
4. Confirm a user without `report_builder.view` gets 403.

## Builder Flow

1. Open `/bao-cao/builder`.
2. Create a tenant-scoped `plan_table` template with:
   - one group row
   - one basic bound row
   - one manual row
   - one formula row
3. Save the template.
4. Reopen it and verify all rows, labels, binding params, and formulas persisted.
5. Try saving a template with an unknown `handler_key`; it must be rejected.
6. Try an advanced condition with an unknown dimension or illegal aggregate; it
   must be rejected before save.

## Runner Flow

1. Open `/bao-cao`.
2. Select the saved template and a month range.
3. Verify bound rows return live values from the tenant datasource.
4. Enter a manual value and save.
5. Reload the report and verify the manual value persisted.
6. Enter a manual cell formula, save, reload, and verify the formula result and
   formula text persisted.
7. Verify a formula row recomputes when manual/bound values change.

## Tenant Isolation

1. Save manual/formula cells for tenant A.
2. Switch to tenant B or use a tenant B user.
3. Verify tenant B cannot read tenant A cells.
4. Verify tenant B cannot write cells into tenant A context.

## Regression Commands

Run these from the matching app directories:

```powershell
# apps/api
python -m ruff check app/reports app/rbac app/devtools tests/reports tests/security/test_rbac_permissions.py
pytest tests/reports tests/contract/test_reports_contract.py tests/security/test_rbac_permissions.py -q

# apps/web
npm run lint
npm test
```

Expected result: all checks pass. Existing test-environment warnings from
Recharts zero-width containers or React Router future flags are acceptable only
when the test suite still passes.
