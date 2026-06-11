# Feature 007: Financial Statements - Bo bao cao tai chinh DNN

## Status

Draft for approval (2026-06-02). **Do not implement until approved.** This feature folder defines the business scope, data contract, and implementation plan for the financial statement viewer only.

## Scope

Build a read-only financial statement viewer that displays the accounting SQL Server financial reports in four statutory tabs:

| Tab | Code | Vietnamese title |
| --- | --- | --- |
| 1 | `B01a-DNN` | Bao cao tinh hinh tai chinh |
| 2 | `B02-DNN` | Bao cao ket qua hoat dong kinh doanh |
| 3 | `B03-DNN` | Bao cao luu chuyen tien te |
| 4 | `F01-DNN` | Bang can doi tai khoan |

Add derived viewer tabs for `B01a-DNN`, `B02-DNN`, and `B03-DNN` month-by-month review. These tabs do not introduce new SQL Server report codes; each tab re-runs the matching approved report code for each calendar month in the selected filter range and renders one comparison grid with consecutive month columns.

The UI follows the accounting software screenshots provided by the user: compact horizontal report tabs, pale-blue report header area, dense grid layout, frozen-looking row labels, numeric columns right-aligned, negative values in red parentheses, and section rows highlighted in light yellow.

## Background

The source accounting database contains:

- `FRReportList` - financial report catalog.
- `SYSReportList` - system report catalog.
- General Ledger financial report functions such as `Func_GLR_GetB01_DN`, `Func_GLR_GetB02_DN`, `Func_GLR_GetB03_DN`, `Func_GLR_GetB09_DN`, `Func_GLR_GetF01`, and `Func_GetData_Ledger_FinanceReport`.

The candidate stored procedures discovered for this feature are:

- `Proc_GL_SelectAll_FRReportList`
- `Proc_GL_SelectPaging_FRReportList`
- `Proc_GL_SelectPageNo_FRReportList`
- `Proc_GL_SelectCount_FRReportList`
- `Proc_GL_CreateFRReportDetail`
- `Proc_GL_CreateFRF01ReportDetail`
- `Proc_GLR_CheckExistFrReportListByReportType`
- `Proc_GLR_GetGLCreatedFinanceReport`

Procedures not in scope:

- `Proc_RP_SelectAll_SYSReportListByReftype` - report list by document `RefType`, not the financial statement catalog.
- `Proc_Ebank_GetListReview` - e-banking review list, unrelated to financial statements.

## User Stories

### US-001 - View financial statement tabs

As an authorized finance user, I want to open one page with four tabs (`B01a-DNN`, `B02-DNN`, `B03-DNN`, `F01-DNN`) so I can switch between statutory financial statements without leaving the module.

### US-002 - Run a report for a fiscal period

As a chief accountant, I want to select fiscal year and report period so the report grid shows the correct current-year and prior-year numbers.

### US-003 - Inspect dense accounting grids

As a finance user, I want row labels, report codes, explanations, and amount columns to stay readable in a wide grid so I can compare line items like in the source accounting software.

### US-004 - Handle unavailable source data

As an operator, I want clear loading, empty, and error states so SQL Server timeouts or missing reports do not look like incorrect zero balances.

### US-005 - View statutory statements by consecutive months

As a finance user, I want month-by-month tabs for `B01a-DNN`, `B02-DNN`, and `B03-DNN` that follow the date filter, so when I choose January 2026 through May 2026 I can inspect each statement for every month from January through May on one screen.

## Requirements

### Report catalog

- The backend loads the financial report catalog from SQL Server using `Proc_GL_SelectAll_FRReportList` or `Proc_GL_SelectPaging_FRReportList`.
- The backend may use `Proc_GL_SelectCount_FRReportList` for pagination or catalog count checks.
- `Proc_GL_SelectPageNo_FRReportList` is not a catalog-list procedure; Phase 0 confirmed it returns only the `RowNum` for one `RefID`.
- The feature filters the catalog to the four approved report codes: `B01a-DNN`, `B02-DNN`, `B03-DNN`, `F01-DNN`.
- The backend validates report availability with `Proc_GLR_CheckExistFrReportListByReportType` when the stored procedure accepts the selected report type/code.

### Report execution

- `B01a-DNN`, `B02-DNN`, and `B03-DNN` are expected to use `Proc_GL_CreateFRReportDetail` or the corresponding read function discovered from that procedure.
- `F01-DNN` is expected to use `Proc_GL_CreateFRF01ReportDetail` or the corresponding read function discovered from that procedure.
- Before implementation, `sp_helptext` must be captured for each procedure to confirm:
  - input parameters
  - whether it writes to persistent tables, temp tables, table variables, or returns a result set directly
  - output column names and result-set order
  - dependency on company-wide settings such as fiscal year, branch, book type, and currency
- If a procedure writes to a persistent accounting table, do not call it with the SaaS datasource read-only account. Instead, identify the underlying read-only function/query path or require an approved backend-only safe execution strategy.

### Filters

The report page supports:

- Fiscal year
- From date
- To date
- Branch/organization unit if supported by the source procedure
- Book type if supported by the source procedure (`finance`, `management`, or source DB equivalent)
- Currency/display unit if supported by the source procedure

Filters are read-only query parameters. They must never expose SQL Server connection strings, passwords, token values, or secret references to the frontend.

For the derived month-by-month tabs, the frontend splits the selected `from_date` / `to_date` range into consecutive calendar months. The first and last months are clamped to the exact selected dates when the range starts or ends mid-month. Each month uses the same backend endpoint and the validated source report code (`B01a-DNN`, `B02-DNN`, or `B03-DNN`). The rendered grid keeps the source report line items and replaces the annual comparison amount columns with one amount column per month. `B01a-DNN` uses each month's ending balance; `B02-DNN` and `B03-DNN` use each month's current-period amount.

### Grid rendering

- Each report returns normalized metadata plus rows.
- Amounts are right-aligned and formatted for Vietnamese finance users.
- Negative amounts display in red parentheses.
- Zero values display as `0`.
- Section/header rows are visually distinct from normal rows.
- Rows support indentation levels.
- Long labels truncate or wrap without breaking column alignment.
- Wide grids use horizontal scrolling with stable column widths.

### Required states

Each tab must support:

- `loading`: shell and tabs remain visible; grid area shows `Data Loading`.
- `success_with_data`: report title, period, columns, and rows render.
- `success_empty`: headers remain visible with an empty message.
- `error`: report-local error message includes datasource timeout/unavailable/report-not-found categories without leaking secrets.

## API Contract

### `GET /api/financial-statements/catalog`

Returns the four available financial statements for the tenant datasource.

```json
{
  "items": [
    {
      "code": "B01a-DNN",
      "title": "Bao cao tinh hinh tai chinh",
      "available": true
    }
  ]
}
```

### `GET /api/financial-statements/{report_code}`

Runs a selected statement for a period.

Query parameters:

- `tenant_id`
- `year`
- `from_date`
- `to_date`
- `branch_id` optional
- `book_type` optional
- `currency` optional

Response shape:

```json
{
  "report_code": "B03-DNN",
  "title": "Bao cao luu chuyen tien te",
  "subtitle": "Nam 2026",
  "method_note": "Theo phuong phap truc tiep",
  "columns": [
    { "key": "label", "label": "Chi tieu", "type": "text", "width": 320 },
    { "key": "code", "label": "Ma so", "type": "text", "width": 72 },
    { "key": "note", "label": "Thuyet minh", "type": "text", "width": 96 },
    { "key": "current_year", "label": "Nam nay", "type": "amount", "width": 160 },
    { "key": "previous_year", "label": "Nam truoc", "type": "amount", "width": 160 }
  ],
  "rows": [
    {
      "key": "row-01",
      "level": 0,
      "kind": "section",
      "label": "I. Luu chuyen tien tu hoat dong kinh doanh",
      "code": null,
      "note": null,
      "values": {
        "current_year": 0,
        "previous_year": 0
      }
    }
  ],
  "source": {
    "procedure": "Proc_GL_CreateFRReportDetail",
    "generated_at": "2026-06-02T00:00:00Z"
  }
}
```

## Security And Tenant Isolation

- Only the backend may connect to the customer SQL Server.
- Customer SQL Server access remains read-only unless a later approved spec explicitly authorizes a safe backend-only write flow.
- No raw SQL is accepted from users.
- Tenant datasource lookup must enforce tenant context.
- Internal admin access to a tenant report requires explicit tenant context and audit logging.
- Logs must redact SQL Server credentials, connection strings, tokens, and secret references.
- PostgreSQL metadata for saved report preferences, if added later, must use tenant-scoped RLS.

## Non-goals

- Editing accounting report definitions in SQL Server.
- Adding, editing, deleting, posting, unposting, or recalculating accounting vouchers.
- Export to Excel/PDF in the first implementation slice unless explicitly approved in tasks.
- Replacing the existing Report Template Engine.
- Building charts, dashboard KPIs, or scenario analysis for these statutory statements.

## Acceptance Criteria

1. The page shows the four statutory tabs: `B01a-DNN`, `B02-DNN`, `B03-DNN`, `F01-DNN`.
2. Each tab runs only through backend endpoints and never receives SQL Server credentials.
3. `B01a-DNN` renders current and beginning/prior period amount columns with financial-statement sections.
4. `B02-DNN` renders P&L rows with report code, explanation, current-year, and prior-year columns.
5. `B03-DNN` renders cash-flow rows with direct-method note and section subtotal rows.
6. `F01-DNN` renders account-balance rows with opening debit/credit, arising debit/credit, and closing debit/credit columns.
7. Negative numbers render in red parentheses and zeros render as `0`.
8. Loading, data, empty, and error states are covered for all four tabs.
9. Backend tests verify tenant datasource isolation and secret redaction.
10. Procedure behavior is documented from `sp_helptext` before implementation starts.
11. The derived month-by-month tabs for `B01a-DNN`, `B02-DNN`, and `B03-DNN` display one comparison grid with one amount column per calendar month in the selected date range, for example January 2026 through May 2026 renders columns `T1/2026` through `T5/2026`.

## Open Questions

- Exact parameter list for each candidate stored procedure.
- Exact SQL output columns for `B01a-DNN`, `B02-DNN`, `B03-DNN`, and `F01-DNN`.
- Whether `Proc_GL_CreateFRReportDetail` and `Proc_GL_CreateFRF01ReportDetail` write persistent data or only create transient result data.
- Whether the source database distinguishes `B01-DNN` and `B01a-DNN` by report type, template code, or display title.
- Whether `F01-DNN` in this customer database is always "Bang can doi tai khoan" or a financial report template named F01.
