# Feature 002: Debt Reports

## Status

Approved. Implementation in progress.

## Prerequisites

- Feature 000 (Product Foundation) — complete.
- Feature 001 (Cashflow Dashboard MVP) — must be approved before 002 starts.

## Scope

Read-only debt reporting module cloned from HCW survey (`debt-2026-05-13-*.png`).

Three tabs under sidebar entry **Công Nợ**:

- `Bảng` — searchable/filterable debt item list with KPI header.
- `Dashboard` — period KPIs (opening, incurred, collected/paid, closing) + per-customer table.
- `Lịch Công Nợ` — month/week calendar of expected due dates.

## Requirements

### Tab Bảng

- 3 KPI cards: Tổng phải thu | Tổng phải trả | Công nợ ròng.
- Filter bar: search | debt_type | status (đang nợ / tất cả) | customer | supplier | creator | year | month | date_from | date_to.
- Table columns: Ngày tạo | Người tạo | Loại | Trạng thái | Hợp đồng | Hóa đơn | Khách hàng / Nhà cung cấp | Giá trị | Sau DC | Đã thanh toán | Còn lại | Hạn thanh toán | Mô tả | Ghi chú | Note | Hành động.
- "Sau DC" column: display `—` in MVP (no adjustment data available).
- "Hành động" column: read-only, no write buttons.
- Empty state: icon + "Chưa có công nợ nào".
- Loading and error states required.
- Pagination required.

### Tab Dashboard

- Period banner: "Kỳ phân tích: Năm XXXX" with note "Số liệu tính theo ngày phát sinh hợp đồng".
- 8 KPI cards in 2 rows (4 receivable + 4 payable):
  - Row 1: Đầu kỳ - Phải thu | Phát sinh - Phải thu | Đã thu - Trong kỳ | Cuối kỳ - Phải thu.
  - Row 2: Đầu kỳ - Phải trả | Phát sinh - Phải trả | Đã trả - Trong kỳ | Cuối kỳ - Phải trả.
- Hero banner (purple gradient): CÔNG NỢ RÒNG CUỐI KỲ with sub-text (phải thu / phải trả cuối kỳ).
- Table "Dư Nợ Phải Thu Theo Khách Hàng" with 9 columns: Khách hàng | Dư nợ đầu kỳ | Phát sinh trong kỳ | Sau điều chỉnh | Đã thu trong kỳ | Dư nợ cuối kỳ | Quá hạn (hiện tại) | Tỷ lệ quá hạn / dư nợ cuối kỳ | Tỷ trọng.
- "Sau điều chỉnh" column: display `—` in MVP.
- Filter: year selector on dashboard (affects both KPIs and table).

### Tab Lịch Công Nợ

- 4 KPI cards: Dự kiến Thu (tháng) | Dự kiến Chi (tháng) | Dòng tiền thuần dự kiến | Quá hạn chưa thu/trả (count, not currency).
- Segmented control: Tháng | Tuần.
- Quick filter: Tất cả | Phải thu | Phải trả.
- Month navigation: < Month Year > | Hôm nay.
- Month view: 7-column grid (CN T2 T3 T4 T5 T6 T7), events placed by DueDate.
- Week view: 7-column grid for the selected week.

## Data Source

`AccountObjectLedger` in customer SQL Server, filtered by:
- `AccountNumber LIKE '131%'` → phải thu (receivable).
- `AccountNumber LIKE '331%'` → phải trả (payable).

Opening balance: accumulated from full transaction history (no OpeningAccountEntry shortcut).

## Permission

`debt.view` — separate permission, not shared with `cashflow.view`.
Seed this permission in the existing permissions seed alongside other foundation permissions.

## Security

- All queries route through backend only; no raw SQL from users.
- Datasource password never exposed to frontend.
- Tenant context (`app.tenant_id`) must be set before every SQL Server query.
- Audit `debt_report_viewed` on each tab load.

## Out of Scope (MVP)

- "Sau DC" / adjustment calculation.
- Supplier debt table (by-supplier breakdown in Dashboard).
- Debt aging buckets.
- Write operations (add/edit/delete debt, lock month).
- Export to Excel.
