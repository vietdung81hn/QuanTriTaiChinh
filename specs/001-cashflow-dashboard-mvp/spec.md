# Feature 001: Cashflow Dashboard MVP

## Status

Approved. Implementation complete (T001–T073 all done, integration QA passed against MRT_DZUNG\SQLEXPRESS / MATECH MOBILE).

## Scope

Read-only cashflow dashboard cloned from HCW survey (`resurvey-2026-05-13-*.png`).

Three tabs under sidebar entry **Quản Trị Dòng Tiền** (KINH DOANH section):

- `Bảng Giao Dịch` — searchable/filterable transaction list with KPI header.
- `Dashboard Phân Tích` — KPI cards, 6 charts, 1 pivot table.
- `Số Dư Quỹ Hiện Tại` — hero KPI, fund balance table, pie chart, history chart.

## Decisions

- **Fund balance**: accumulated from full `GeneralLedger` transaction history. No `OpeningAccountEntry` dependency.
- **Internal fund transfers**: excluded from net cashflow KPI. `BAInternalTransfer` does not appear in `View_BADepositWithDraw`; the UNION base query naturally excludes it.
- **Chart library**: Recharts — for all chart components in this feature and features 002–004.
- **`DisplayOnBook` filter**: `WHERE DisplayOnBook = 1` on both `View_CAReceiptPayment` and `View_BADepositWithDraw`. Only posted/approved vouchers are included.
- **`AccountObjectType`**: `0 = Khách hàng`, `1 = Nhà cung cấp` (from `AccountObjectGroup.AccountObjectType` in MDM survey — verify with test data during T056).

## Permission

`cashflow.view` — already exists in foundation seed (`apps/api/app/devtools/seed_foundation.py`). No new permission needed.

---

## Requirements

### Shared Filter Bar (all tabs)

10 filter fields matching HCW screenshot exactly:

| # | Field | Label in UI | API parameter |
|---|---|---|---|
| 1 | Search | "Tìm kiếm giao dịch..." | `q` |
| 2 | Transaction type | "Tất cả loại" | `type` (all/inflow/outflow) |
| 3 | Category | "Tất cả danh mục" | `category_id` (ReasonTypeID) |
| 4 | Fund | "Tất cả quỹ" | `fund_id` (BankAccountID or 'cash') |
| 5 | Year | "2026" | `year` |
| 6 | Month | "Tháng 5" / "Tất cả tháng" | `month` |
| 7 | Date from | "dd/mm/yyyy" | `date_from` |
| 8 | Date to | "dd/mm/yyyy" | `date_to` |
| 9 | Group | "Tất cả nhóm" | `group` (OrganizationUnitID) |
| 10 | Creator | "Tất cả người tạo" | `created_by` |

Default state: Năm = current year, Tháng = current month, all others = "Tất cả".

Filter changes must recalculate KPI cards, charts, and tables consistently on all tabs.

### 4 UI states required for every data fetch

```
loading → success (has data) → success (empty) → error
```

- **Loading**: sidebar intact, content area shows skeleton, toast "Đang tải dữ liệu..." at bottom-right.
- **Empty**: KPI cards show 0, table shows headers + "Chưa có giao dịch nào", charts show empty state message. Never treat empty as an error.
- **Error**: datasource connection failed or query timeout → show error message and "Làm mới" button.

---

### Tab Bảng Giao Dịch

**Action bar** (read-only SaaS — write buttons from HCW are removed):
- "Làm mới" button — triggers re-fetch with current filter state.
- No "Thêm giao dịch", "Thêm hàng loạt", "Chuyển quỹ", "Khóa tháng" buttons.

**3 KPI cards**:

| Card | Label | Formula |
|---|---|---|
| 1 | TỔNG DÒNG THU | SUM(TotalAmount) WHERE type=inflow |
| 2 | TỔNG DÒNG CHI | SUM(TotalAmount) WHERE type=outflow |
| 3 | DÒNG TIỀN THUẦN | total_inflow − total_outflow (signed, + or −) |

**Transaction table columns** (exact order from screenshot):

| # | Column header | Source field |
|---|---|---|
| — | Checkbox | selection (frontend only) |
| 1 | NGÀY GIỜ | `ref_date` |
| 2 | NGƯỜI TẠO | `created_by` |
| 3 | LOẠI | `flow_type` (Thu / Chi) |
| 4 | NHÓM | `group_name` |
| 5 | DANH MỤC | `category_name` |
| 6 | QUỸ | `fund_name` |
| 7 | KHÁCH HÀNG | `customer_name` |
| 8 | NHÀ CUNG CẤP | `supplier_name` |
| 9 | HỢP ĐỒNG | `contract_code` |
| 10 | HÓA ĐƠN | `invoice_no` |
| 11 | SỐ TIỀN | `amount` (formatted VND) |
| 12 | MÔ TẢ | `description` |
| 13 | GHI CHÚ QUAN TRỌNG | `note` |

- Pagination required. Default page size: 50.
- Empty state text: "Chưa có giao dịch nào" with sub-text "Không có giao dịch phù hợp với bộ lọc hiện tại".

---

### Tab Dashboard Phân Tích

**3 KPI cards** (same as Tab Bảng, recalculated from same filter):

| Card | Label |
|---|---|
| 1 | Tổng dòng thu (green) |
| 2 | Tổng dòng chi (red/orange) |
| 3 | Dòng tiền thuần (signed, blue/scales icon) |

**Charts** (6 charts):

| # | Title | Type | Dataset | Config |
|---|---|---|---|---|
| 1 | Tổng Dòng Thu & Tổng Dòng Chi Theo Ngày | Grouped bar | `cashflow.by_day` | X=date, Y=VND; green bars=inflow, red bars=outflow |
| 2 | Dòng Thu, Dòng Chi & Dòng Tiền Thuần Theo Tháng | Combo bar+line | `cashflow.by_month` | Bars=inflow+outflow, line=net (X=T1–T12) |
| 3 | Cơ Cấu Dòng Thu | Donut/pie | `cashflow.inflow_structure` | Legend shows category names + amounts |
| 4 | Cơ Cấu Dòng Chi | Donut/pie | `cashflow.outflow_structure` | Empty state: "Không có dữ liệu chi" |
| 5 | Top 10 Khách Hàng (Dòng Thu Lớn Nhất) | Horizontal bar | `cashflow.top_customers` | Sorted descending |
| 6 | Top 10 Nhà Cung Cấp (Dòng Chi Lớn Nhất) | Horizontal bar | `cashflow.top_suppliers` | Empty state: "Không có dữ liệu" |

**Table**:

| Component | Title | Dataset | Columns |
|---|---|---|---|
| CashflowPivotTable | Phân Tích Dòng Tiền Theo Hạng Mục | `cashflow.category_pivot` | #, Loại/Tên hạng mục, T1–T12, Grand Total |

Pivot table rows: grouped by flow type (DÒNG THU / DÒNG CHI), one sub-row per category, footer row DÒNG TIỀN THUẦN.

---

### Tab Số Dư Quỹ Hiện Tại

**Hero KPI** (full-width green banner):

| Label | Value |
|---|---|
| TỔNG SỐ DƯ CUỐI KỲ | SUM(balance) across all funds |
| Sub-label | "Số dư quỹ hiện tại" |

Default `as_of_date` = today.

**Fund balance detail table**:

| # | Column | Source |
|---|---|---|
| — | Row number | sequence |
| 1 | Tên quỹ | `fund_name` |
| 2 | Số dư cuối kỳ (hiện tại) | `balance` formatted VND |
| 3 | Progress bar (inline) | `ratio` — visual width |

Sorted descending by balance. Show all funds including those with balance = 0.

**Pie chart** — Cơ Cấu Số Dư Các Quỹ:
- Dataset: derived from `FundBalanceSummary.funds`.
- Legend: fund names.

**History chart** — Lịch Sử Số Tiền Giao Dịch Vào / Ra:
- Dataset: `funds.history`.
- Type: line or area chart. X=date, Y=VND. Two series: Vào (inflow, green) and Ra (outflow, red).
- Default: all funds, current year.

---

## Data Sources

| Source | Used for |
|---|---|
| `View_CAReceiptPayment` (DisplayOnBook=1) | Cash transactions (111%) |
| `View_BADepositWithDraw` (DisplayOnBook=1) | Bank transactions (112%) |
| `CABAReasonType` | Category names |
| `BankAccount` | Fund names for bank accounts |
| `OrganizationUnit` | Group names |
| `GeneralLedger` (111% + 112%) | Fund balances and fund history |

Internal transfers (`BAInternalTransfer`) are not included — they do not appear in `View_BADepositWithDraw`.

---

## Security

- All queries route through backend only; no raw SQL from users.
- Datasource password never exposed to frontend.
- Tenant context (`app.tenant_id`) set before every SQL Server query.
- Audit event `cashflow_report_viewed` on each tab load (reuse `report_viewed` pattern from `audit/hooks.py`).
- Permission check: `cashflow.view` via `RbacService` on every endpoint.
- Return 502 with `datasource_connection_failed` if SQL Server is unreachable.

---

## Out of Scope (MVP)

- Adding, editing, or deleting transactions.
- Bulk add ("Thêm hàng loạt").
- Fund transfer ("Chuyển quỹ") write operations.
- Month lock ("Khóa tháng").
- Export to Excel or PDF.
- Branch/department sub-filter beyond OrganizationUnit.
- "Sau DC" (adjustment) column.
- Custom date range beyond year/month defaults.
- Cache of SQL Server data in PostgreSQL.
