# Research: Financial Statements

## Decision 1 - Use `FRReportList` for the catalog

Decision: The financial statement catalog is based on `FRReportList`, accessed through `Proc_GL_SelectAll_FRReportList` or `Proc_GL_SelectPaging_FRReportList`, and optionally counted through `Proc_GL_SelectCount_FRReportList`.

Rationale: Project database notes identify `FRReportList` as "Danh sach bao cao tai chinh", while `SYSReportList` is the broader system report catalog.

Phase 0 correction: `Proc_GL_SelectPageNo_FRReportList` does not return the catalog. It builds dynamic SQL to return only `RowNum` for one `RefID`.

Alternatives considered:

- `Proc_RP_SelectAll_SYSReportListByReftype`: rejected because it is tied to document `RefType` reports, not the financial statement catalog.
- Hard-coded four tabs only: useful for the UI, but backend should still verify availability against the accounting database.

## Decision 2 - Four fixed statutory tabs for MVP

Decision: The MVP exposes exactly four tabs:

- `B01a-DNN`
- `B02-DNN`
- `B03-DNN`
- `F01-DNN`

Rationale: The user explicitly requested these four reports and provided reference screenshots. A fixed tab set gives a clear MVP and avoids exposing unrelated accounting report templates.

## Decision 3 - Normalize result sets into one grid contract

Decision: Backend normalizes each report into `{ columns, rows, metadata }`, while report-specific column presets are retained.

Rationale: `B01a-DNN`, `B02-DNN`, and `B03-DNN` share a financial statement shape. `F01-DNN` has an account balance shape, but still fits a grid response.

## Decision 4 - Treat `Create...` procedures as untrusted until inspected

Decision: `Proc_GL_CreateFRReportDetail` and `Proc_GL_CreateFRF01ReportDetail` must be inspected with `sp_helptext` before implementation.

Rationale: The project requires read-only SQL Server access. A procedure named `Create` may populate temp tables, table variables, report cache tables, or persistent tables. Only temp-only/read-only behavior is acceptable under the current security rules.

Resolution needed before implementation:

- exact SQL text
- writes to permanent tables or not
- whether execution succeeds under a read-only SQL Server login
- whether there is a lower-level read function such as `Func_GLR_GetB01_DN`, `Func_GLR_GetB02_DN`, `Func_GLR_GetB03_DN`, or `Func_GLR_GetF01`

## Decision 5 - Keep export and drill-down out of MVP

Decision: The first version displays reports only.

Rationale: Export/print/drill-down increase scope and may require additional SQL Server procedures or template metadata. The immediate goal is faithful report viewing.

## Procedure Discovery Checklist

For each candidate procedure, capture:

- Parameter list and data types
- Required defaults
- Whether parameters are output parameters
- First result-set schema
- Dynamic SQL usage
- Writes to temp tables
- Writes to permanent tables
- Source functions/tables used
- Required permissions

Candidate SQL:

```sql
SELECT
    p.name AS procedure_name,
    m.definition
FROM sys.procedures p
JOIN sys.sql_modules m ON m.object_id = p.object_id
WHERE p.name IN (
    'Proc_GL_SelectPageNo_FRReportList',
    'Proc_GL_SelectCount_FRReportList',
    'Proc_GLR_CheckExistFrReportListByReportType',
    'Proc_GL_CreateFRReportDetail',
    'Proc_GL_CreateFRF01ReportDetail'
);
```

## Phase 0 Findings (2026-06-02)

Connection used:

- Server: `MRT_DZUNG\SQLEXPRESS`
- Database: `KETOAN2026`
- Auth: Windows auth as `MRT_DZUNG\ADMIN`

No secrets or connection strings were captured.

### Procedure existence and parameters

| Procedure | Parameters | Finding |
| --- | --- | --- |
| `Proc_GL_SelectPageNo_FRReportList` | `@sort nvarchar(255)`, `@where nvarchar(max)`, `@RefID uniqueidentifier` | Helper only; returns `RowNum` for a selected `RefID`. |
| `Proc_GL_SelectCount_FRReportList` | `@where nvarchar(max)` | Returns `COUNT(*)` from `FRReportList` using dynamic where text. |
| `Proc_GL_SelectAll_FRReportList` | `@BranchID nvarchar(max)`, `@DisplayOnBook int` | Better catalog candidate; returns `FRReportList` rows plus `BranchName`. |
| `Proc_GL_SelectPaging_FRReportList` | `@sort nvarchar(255)`, `@skip int`, `@take int`, `@where nvarchar(max)` | Better paged catalog candidate; returns `FRReportList` rows plus `BranchName`. |
| `Proc_GLR_CheckExistFrReportListByReportType` | `@BranchID uniqueidentifier`, `@FromDate datetime`, `@ToDate datetime`, `@Reftype int`, `@ReportType nvarchar(100)`, `@DisplayOnBook int` | Returns count for available report type in saved `FRReportList`. |
| `Proc_GL_CreateFRReportDetail` | branch/date/prior-date/include flags/report flags | Creates B01/B02/B03 detail rows in a table variable and selects them. |
| `Proc_GL_CreateFRF01ReportDetail` | branch/date/balance-side/report flags | Creates F01 account-balance rows in a table variable and selects them. |
| `Proc_GLR_GetGLCreatedFinanceReport` | `@RefID`, print flags | Reads persisted `FRReportList` + `FRReportDetail`; returns multiple result sets for previously created reports. |

### Catalog status

`FRReportList` currently has no rows in `KETOAN2026` in this environment. The table schema has 39 columns including:

- `RefID`
- `DisplayOnBook`
- `BranchID`
- `Period`
- `Year`
- `PeriodName`
- `ReportName`
- `RefType`
- `FromDate`
- `ToDate`
- `IsIncludedB02`
- `IsIncludedB03`
- `IsIncludedF01`
- `IsIncludedB03_Indirect`
- `IsB01bDNN`
- `CurrencyID`

Because the catalog is empty, Phase 0 could not confirm real saved report instances. Implementation should support both paths:

- live generation through `Proc_GL_CreateFRReportDetail` / `Proc_GL_CreateFRF01ReportDetail`
- reading saved report instances through `Proc_GLR_GetGLCreatedFinanceReport` when a `RefID` exists

### Report type mapping

`Proc_GL_CreateFRReportDetail` returns a `ReportType` column:

| ReportType | Report |
| --- | --- |
| `1` | B01/B01a financial position report |
| `2` | B02 income statement |
| `3` | B03 cash flow, direct method when `@IsIncludedB03 = 1` |
| `6` | B03 cash flow, indirect method when `@IsIncludedB03Indirect = 1` |

`Proc_GLR_CheckExistFrReportListByReportType` additionally treats:

- `@ReportType = '4'` as F01 when `IsIncludedF01 = 1`
- `@ReportType = '7'` as B01b-DNN-related logic
- `@ReportType = '8'`, `'9'`, `'10'` as F03/F04/F02-related logic

`F01-DNN` is generated through `Proc_GL_CreateFRF01ReportDetail`, not through `Proc_GL_CreateFRReportDetail`.

### Detail procedure result sets

`Proc_GL_CreateFRReportDetail` executed with a sample 2026 period and returned 237 rows:

- `ReportType = 1`: 117 rows
- `ReportType = 2`: 24 rows
- `ReportType = 3`: 96 rows

Output columns:

```text
ReportDetailID, RefID, ReportType, ItemID, ItemCode, ItemName,
ItemNameEnglish, ItemIndex, Description, Category, FormulaType,
FormulaFrontEnd, Formula, Amount, PrevAmount, Hidden, IsBold,
IsItalic, SortOrder
```

`Proc_GL_CreateFRF01ReportDetail` executed with the same sample period and returned 236 rows.

Output columns:

```text
ReportDetailID, RefID, AccountNumber, AccountName, AccountNameEnglish,
AccountCategoryKind, AccountID, ParentID, IsParent, Grade, AccountKind,
SortOrder, OpeningDebitAmount, OpeningCreditAmount, DebitAmount,
CreditAmount, ClosingDebitAmount, ClosingCreditAmount
```

### Side-effect classification

Static `sp_helptext`/`sys.sql_modules` analysis found:

- `Proc_GL_CreateFRReportDetail` inserts into table variable `@tblFRReportDetail`, then selects from it.
- `Proc_GL_CreateFRF01ReportDetail` inserts into table variable `@tblFRF01`, then selects from it.
- No `INSERT`, `UPDATE`, or `DELETE` targets against permanent tables were found in those two detail procedures.
- Both procedures depend on read functions such as `Func_GLR_GetB01_DN`, `Func_GLR_GetB02_DN`, `Func_GLR_GetB03_DN`, `Func_GLR_GetB03_DN_Indirect`, `Func_GLR_GetF01`, and summary variants.

This supports treating the detail procedures as live read/report-building procedures, but T008 remains open until the same calls are verified under the actual read-only SQL Server login used by the SaaS datasource.

### Output discovery caveat

`sp_describe_first_result_set` works for `Proc_GL_CreateFRF01ReportDetail`.

`sp_describe_first_result_set` does not work for `Proc_GL_CreateFRReportDetail` because SQL Server cannot reconcile a branch that calls `Proc_GL_CreateFRReportDetail_MidYear`. The output schema above was captured by executing the procedure with sample read parameters and inspecting the cursor metadata.

### Read-only login verification on `MATECH MOBILE`

The supplied SQL login was tested against:

- Server: `MRT_DZUNG\SQLEXPRESS`
- Database: `MATECH MOBILE`
- Login: `ketoan_reader`

Permission checks:

- `IS_SRVROLEMEMBER('sysadmin') = 0`
- `IS_MEMBER('db_datareader') = 1`
- `IS_MEMBER('db_datawriter') = 0`
- `IS_MEMBER('db_owner') = 0`

`dbo.FRReportList` is visible and selectable to the reader login, but currently has `0` rows in `MATECH MOBILE`.

Initial test result: the reader login did **not** have execute permission on the required procedures. Direct execution returned SQL Server error 229 (`EXECUTE permission was denied`) for:

- `dbo.Proc_GL_CreateFRReportDetail`
- `dbo.Proc_GL_CreateFRF01ReportDetail`
- `dbo.Proc_GL_SelectAll_FRReportList`
- `dbo.Proc_GL_SelectPaging_FRReportList`

The database owner then granted execute on the approved read/report procedures without granting table write roles:

```sql
GRANT EXECUTE ON dbo.Proc_GL_SelectAll_FRReportList TO ketoan_reader;
GRANT EXECUTE ON dbo.Proc_GL_SelectPaging_FRReportList TO ketoan_reader;
GRANT EXECUTE ON dbo.Proc_GL_SelectCount_FRReportList TO ketoan_reader;
GRANT EXECUTE ON dbo.Proc_GLR_CheckExistFrReportListByReportType TO ketoan_reader;
GRANT EXECUTE ON dbo.Proc_GL_CreateFRReportDetail TO ketoan_reader;
GRANT EXECUTE ON dbo.Proc_GL_CreateFRF01ReportDetail TO ketoan_reader;
GRANT EXECUTE ON dbo.Proc_GLR_GetGLCreatedFinanceReport TO ketoan_reader;
```

Do not grant `db_datawriter`, `db_owner`, `sysadmin`, or direct SQL Server write permissions for this feature.

After these grants, `ketoan_reader` successfully executed:

- `Proc_GL_SelectAll_FRReportList`: 0 saved catalog rows, expected for this database state.
- `Proc_GL_CreateFRReportDetail`: 160 live statement rows.
- `Proc_GL_CreateFRF01ReportDetail`: 138 account-balance rows.

Docker connectivity finding:

- From `docker-api-1`, `MRT_DZUNG\SQLEXPRESS` timed out.
- From `docker-api-1`, `host.docker.internal\SQLEXPRESS` connected successfully with SQL auth.

The tenant datasource for tenant `a1f3586f-b77c-4c3c-bf87-c93f5b09508f` was updated to:

- `server_host = host.docker.internal`
- `instance_name = SQLEXPRESS`
- `database_name = MATECH MOBILE`
- `username = ketoan_reader`
- `use_windows_auth = false`
- `encrypt_connection = false`
- `trust_server_certificate = true`

The password is stored only through the app secret provider.

API code-path validation from inside `docker-api-1`:

- `get_catalog(...)`: 4 catalog items.
- `run_report(..., B01a-DNN, 2026)`: 67 rows.
- `run_report(..., F01-DNN, 2026)`: 138 rows.

### Windows auth verification on `MATECH MOBILE`

Per user direction, Phase 0 was also validated with Windows authentication against:

- Server: `MRT_DZUNG\SQLEXPRESS`
- Database: `MATECH MOBILE`
- Login: `MRT_DZUNG\ADMIN`

Permission checks for this Windows-auth session:

- `IS_SRVROLEMEMBER('sysadmin') = 1`
- `IS_MEMBER('db_datareader') = 1`
- `IS_MEMBER('db_datawriter') = 1`
- `IS_MEMBER('db_owner') = 1`

This confirms Windows auth is usable for local discovery/development, but it is not a read-only production posture.

Procedure validation on `MATECH MOBILE` with Windows auth:

| Procedure | Result |
| --- | --- |
| `Proc_GL_SelectAll_FRReportList` | Executed successfully; returned catalog schema, `0` rows. |
| `Proc_GL_SelectPaging_FRReportList` | Executed successfully; returned catalog schema, `0` rows. |
| `Proc_GL_CreateFRReportDetail` | Executed successfully; returned `160` rows. |
| `Proc_GL_CreateFRF01ReportDetail` | Executed successfully; returned `138` rows. |

`Proc_GL_CreateFRReportDetail` row distribution on `MATECH MOBILE`:

- `ReportType = 1`: 67 rows
- `ReportType = 2`: 20 rows
- `ReportType = 3`: 73 rows

Conclusion for implementation planning:

- Local/dev work may proceed using Windows auth as directed.
- Production SaaS datasource should still use a least-privilege Windows or SQL login. That login needs `SELECT` on required read tables and `EXECUTE` on approved report procedures, but must not have `db_datawriter`, `db_owner`, or `sysadmin`.

## UI Research Notes From Provided Screenshots

Common style:

- top tab strip uses compact report-code labels
- active tab uses a yellow highlight
- inactive tabs are blue
- report title is centered
- year/period subtitle sits below title
- grid is dense and spreadsheet-like
- section rows are yellow or bold
- negative values are red and wrapped in parentheses

Report-specific observations:

### `B01a-DNN`

- Title: `BAO CAO TINH HINH TAI CHINH`
- Subtitle: date/period, e.g. `Tai ngay 31 thang 12 nam 2026`
- Has optional checkbox/input area for audit information.
- Has a right panel for `Chenh lech Tai san - Nguon von`.

### `B02-DNN`

- Title: `BAO CAO KET QUA HOAT DONG KINH DOANH`
- Main columns: `Chi tieu`, `Ma so`, `Thuyet minh`, `Nam nay`, `Nam truoc`.
- Profit/loss lines can be negative.

### `B03-DNN`

- Title: `BAO CAO LUU CHUYEN TIEN TE`
- Method note: `Theo phuong phap truc tiep`.
- Has operating, investing, and financing cash-flow sections.

### `F01-DNN`

- Title: `BANG CAN DOI TAI KHOAN`
- Main columns: account number/name plus opening, arising, closing debit/credit pairs.
- Requires wide horizontal layout and stable numeric columns.

## Open Research Items

- Confirm whether the exact source code is `B01a-DNN`, `B01-DNN`, or another report type value in SQL Server.
- Confirm if prior-year values are computed by the same procedure or require a second call.
- Confirm whether branch filtering is supported.
- Confirm whether book type is controlled by `IsPostedFinance`, `IsPostedManagement`, `DisplayOnBook`, or procedure parameters.
- Confirm whether the reports use DNN or DN templates consistently per tenant.
