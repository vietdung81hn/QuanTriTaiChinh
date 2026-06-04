# Implementation Plan: Financial Statements

Derived from user-provided accounting report screenshots and the SQL Server procedure discovery notes (2026-06-02).

---

## 1. Architecture

```text
Frontend (React/Vite/TS)
  FinancialStatementsPage
    Filter bar
    Report tabs
      B01aDnnTab - Bao cao tinh hinh tai chinh
      B02DnnTab  - Bao cao ket qua hoat dong kinh doanh
      B03DnnTab  - Bao cao luu chuyen tien te
      F01DnnTab  - Bang can doi tai khoan
    FinancialStatementGrid

Backend (FastAPI)
  /api/financial-statements
    GET /catalog
    GET /{report_code}

SQL Server accounting datasource (read-only)
  FRReportList catalog
  Proc_GL_SelectAll_FRReportList
  Proc_GL_SelectPaging_FRReportList
  Proc_GL_SelectPageNo_FRReportList
  Proc_GL_SelectCount_FRReportList
  Proc_GLR_CheckExistFrReportListByReportType
  Proc_GL_CreateFRReportDetail
  Proc_GL_CreateFRF01ReportDetail
  Proc_GLR_GetGLCreatedFinanceReport
```

## 2. Implementation Phases

### Phase 0 - Procedure discovery and approval gate

Capture procedure definitions and sample outputs from the customer SQL Server:

```sql
EXEC sp_helptext 'Proc_GL_SelectAll_FRReportList';
EXEC sp_helptext 'Proc_GL_SelectPaging_FRReportList';
EXEC sp_helptext 'Proc_GL_SelectPageNo_FRReportList';
EXEC sp_helptext 'Proc_GL_SelectCount_FRReportList';
EXEC sp_helptext 'Proc_GLR_CheckExistFrReportListByReportType';
EXEC sp_helptext 'Proc_GL_CreateFRReportDetail';
EXEC sp_helptext 'Proc_GL_CreateFRF01ReportDetail';
EXEC sp_helptext 'Proc_GLR_GetGLCreatedFinanceReport';
```

Also capture metadata without running unsafe writes:

```sql
EXEC sp_describe_first_result_set N'EXEC dbo.Proc_GL_CreateFRReportDetail ...';
EXEC sp_describe_first_result_set N'EXEC dbo.Proc_GL_CreateFRF01ReportDetail ...';
```

If `sp_describe_first_result_set` cannot resolve dynamic SQL, run the procedures only in an approved read-only/sandboxed accounting copy or with a confirmed non-persistent temp-only behavior.

Deliverables:

- exact proc parameters
- exact result columns
- side-effect classification
- report-code mapping table

### Phase 1 - Backend contract

Add a backend module:

```text
apps/api/app/financial_statements/
  __init__.py
  routes.py
  schemas.py
  service.py
  sqlserver.py
```

Responsibilities:

- Resolve tenant datasource through existing datasource service.
- Enforce read-only SQL Server connection.
- Call catalog/detail procedures with bound parameters only.
- Normalize SQL Server result sets to a common report grid shape.
- Return localizable error categories without leaking SQL or secrets.

### Phase 2 - Frontend shell and tabs

Add:

```text
apps/web/src/pages/financial-statements/
  FinancialStatementsPage.tsx
  FinancialStatementFilterBar.tsx
  FinancialStatementGrid.tsx
  api.ts
```

Expected UI:

- App-shell page, no marketing hero.
- Compact report tabs similar to the screenshots:
  - inactive tabs pale blue
  - active tab yellow
  - short code labels visible at all times
- Report title centered above the grid.
- Filter bar above tabs or directly under module header, depending on existing shell spacing.
- Dense grid with horizontal scroll.

### Phase 3 - Report-specific column presets

Normalize reports using four presets:

#### `B01a-DNN`

Columns:

- `Chi tieu`
- `Ma so`
- `Thuyet minh`
- `So cuoi nam`
- `So dau nam`

Optional right-side reconciliation panel if source result includes asset-source difference values:

- `Dau ky`
- `Cuoi ky`

#### `B02-DNN`

Columns:

- `Chi tieu`
- `Ma so`
- `Thuyet minh`
- `Nam nay`
- `Nam truoc`

#### `B03-DNN`

Columns:

- `Chi tieu`
- `Ma so`
- `Thuyet minh`
- `Nam nay`
- `Nam truoc`

Header note:

- `Theo phuong phap truc tiep`

#### `F01-DNN`

Columns:

- `So tai khoan`
- `Ten tai khoan`
- `Dau ky - No`
- `Dau ky - Co`
- `Phat sinh - No`
- `Phat sinh - Co`
- `Cuoi ky - No`
- `Cuoi ky - Co`

Rows may have account hierarchy indentation based on account number length or source-provided level.

### Phase 4 - Testing and QA

Backend tests:

- catalog filters to four report codes
- report-code validation rejects unknown code
- tenant datasource isolation
- SQL Server secret redaction
- procedure result normalization for all four report types using fixtures
- error categories for timeout, missing report, and datasource unavailable

Frontend tests:

- four tabs render
- active tab changes report code
- filter changes refetch data
- grid renders each report's columns
- negative amount formatting
- loading, empty, error states

Browser QA:

- desktop screenshot of all four tabs
- check no text overlap
- check horizontal scroll works for `F01-DNN`
- compare visual density with the provided accounting software screenshots

## 3. Backend API Details

### Catalog

```http
GET /api/financial-statements/catalog?tenant_id={tenant_id}
```

Backend flow:

1. Resolve tenant datasource.
2. Execute `Proc_GL_SelectAll_FRReportList` or `Proc_GL_SelectPaging_FRReportList`.
3. Filter/normalize report entries.
4. Return only the approved four codes.

### Run report

```http
GET /api/financial-statements/{report_code}?tenant_id={tenant_id}&year=2026&from_date=2026-01-01&to_date=2026-12-31
```

Backend flow:

1. Validate `report_code` against enum.
2. Resolve tenant datasource.
3. Check availability if proc parameters are known.
4. Execute the mapped detail procedure/read function.
5. Normalize rows.
6. Return response.

## 4. Data Normalization Rules

- All monetary values become JSON numbers or strings if precision requires decimal serialization.
- The frontend owns display formatting.
- SQL Server `NULL` amounts become `0` only when the source semantics confirm blank means zero; otherwise return `null`.
- Each row gets a stable `key`.
- Section rows use `kind: "section"`.
- Total/subtotal rows use `kind: "total"`.
- Normal detail rows use `kind: "detail"`.
- Indentation is represented by `level`.

## 5. Security Rules

- No raw SQL from users.
- No SQL Server credentials in frontend or logs.
- Backend logs include report code, tenant ID, and error category only.
- SQL Server queries/procedure calls use parameter binding.
- Customer SQL Server role stays read-only.
- If a stored procedure cannot run under read-only permissions, implementation stops until a safe approved path is specified.

## 6. Frontend Design Notes

Use the `hcw-finance-frontend` skill constraints:

- operational, dense report screen
- fixed app sidebar and scrollable content area
- no landing page
- stable grid dimensions
- Vietnamese finance formatting
- loading/data/empty/error states for every tab

Visual details from screenshots:

- active tab background: pale yellow
- inactive tab background: pale blue
- report area background: pale blue header, white grid
- grid borders subtle but visible
- section rows light yellow
- amount cells right-aligned
- selected/focused cell may use blue highlight if keyboard navigation is later added

## 7. Rollout

First implementation slice:

- Backend fixtures and API shape
- Frontend page with mocked/fixture data
- No SQL Server procedure execution in production path until Phase 0 is approved

Second implementation slice:

- Wire SQL Server read-only procedure calls
- Verify against real customer accounting data

Deferred:

- Excel/PDF export
- Print template matching
- Saved user preferences
- Drill-down to accounting vouchers
- AI explanation of report movements
