# Quickstart: Cashflow Dashboard MVP

## Manual QA checklist (run after Phase 12)

### Setup

1. Connect the test tenant datasource to `MATECH MOBILE` SQL Server.
2. Open the app and log in with a user that has the `cashflow.view` permission.
3. Navigate to "Quản Trị Dòng Tiền" in the KINH DOANH sidebar section.

---

### Loading state

1. Hard-refresh the page or navigate away and back to `/cashflow`.
2. Confirm sidebar remains visible during load.
3. Confirm content area shows skeleton/spinner.
4. Confirm toast "Đang tải dữ liệu..." appears at bottom-right while data is loading.

---

### Tab Bảng Giao Dịch

1. Default filter: Năm = current year, Tháng = current month, all others = Tất cả.
2. Confirm 3 KPI cards render: TỔNG DÒNG THU | TỔNG DÒNG CHI | DÒNG TIỀN THUẦN.
3. Confirm table header shows all 13 column headers: NGÀY GIỜ through GHI CHÚ QUAN TRỌNG.
4. Change filter to Năm = 2026, Tất cả tháng → table repopulates, KPIs recalculate.
5. Filter by loại = "Thu" → TỔNG DÒNG CHI card becomes 0 đ; table shows only Thu rows.
6. Filter by loại = "Chi" → TỔNG DÒNG THU card becomes 0 đ.
7. Apply a date range that returns no results → empty state "Chưa có giao dịch nào" appears; KPI cards show 0 đ; no error shown.
8. Confirm "Làm mới" button re-triggers fetch.
9. Confirm pagination: change to page 2 → different rows load.
10. Confirm no "Thêm giao dịch", "Chuyển quỹ", or "Khóa tháng" buttons visible.

---

### Tab Dashboard Phân Tích

1. Switch to Dashboard Phân Tích tab.
2. Set filter: Năm = 2026, Tất cả tháng.
3. Confirm KPI cards:
   - TỔNG DÒNG THU = **85.279.298.407 đ**
   - TỔNG DÒNG CHI = **84.580.227.586 đ**
   - DÒNG TIỀN THUẦN = **+699.070.821 đ**
4. Confirm biểu đồ "Tổng Dòng Thu & Tổng Dòng Chi Theo Ngày" renders as a bar chart with green (thu) and red/orange (chi) bars.
5. Confirm biểu đồ "Dòng Thu, Dòng Chi & Dòng Tiền Thuần Theo Tháng" renders as combo bar+line with T1–T12 on X-axis.
6. Confirm "Cơ Cấu Dòng Thu" donut chart renders with legend including "Thu tiền IAP - 5113".
7. Confirm "Cơ Cấu Dòng Chi" donut chart renders (or shows "Không có dữ liệu" if filtered to inflow only).
8. Confirm "Top 10 Khách Hàng" horizontal bar chart renders with customer names.
9. Confirm "Top 10 Nhà Cung Cấp" horizontal bar chart renders (or "Không có dữ liệu").
10. Confirm bảng pivot "Phân Tích Dòng Tiền Theo Hạng Mục" renders with T1–T12 column headers.
11. In pivot table: row "Thu tiền IAP - 5113" Grand Total = **71.877.283.560 đ**.
12. Filter by danh mục = "Thu tiền IAP - 5113" → TỔNG DÒNG THU = 71.877.283.560 đ; outflow charts show "Không có dữ liệu".
13. Change filter → KPIs, charts, and pivot table all recalculate consistently.

---

### Tab Số Dư Quỹ Hiện Tại

1. Switch to Số Dư Quỹ Hiện Tại tab.
2. Confirm hero banner (green gradient) shows:
   - "TỔNG SỐ DƯ CUỐI KỲ" label
   - Amount = **3.257.026.644 đ**
   - "Số dư quỹ hiện tại" sub-label
3. Confirm "Chi Tiết Số Dư" table has columns: # | Tên quỹ | Số dư cuối kỳ (hiện tại) | progress bar.
4. Confirm 10 fund rows in table, first row = TIẾT KIỆM.
5. Confirm fund values:
   - TIẾT KIỆM = **2.000.000.000 đ**
   - Tiền mặt = **958.553.509 đ**
   - PAYONEER = **121.426.760 đ**
   - PPMATECH = **87.356.178 đ**
6. Confirm progress bar for TIẾT KIỆM is the widest (largest ratio ~61.4%).
7. Confirm "Cơ Cấu Số Dư Các Quỹ" pie chart renders with fund names in legend.
8. Confirm pie segments are proportional to fund balances.
9. Confirm "Lịch Sử Số Tiền Giao Dịch Vào / Ra" chart renders with Vào (green) and Ra (red) series.

---

### Error state

1. Disconnect or misconfigure the test datasource.
2. Navigate to any tab.
3. Confirm error message appears (not blank screen or crash).
4. Confirm "Làm mới" button is visible.
5. Reconnect datasource → click "Làm mới" → data loads correctly.

---

## Reference KPI values (Năm 2026, test tenant MATECH MOBILE)

| Metric | Expected value |
|---|---:|
| Tổng dòng thu | 85.279.298.407 đ |
| Tổng dòng chi | 84.580.227.586 đ |
| Dòng tiền thuần | +699.070.821 đ |
| Tổng số dư cuối kỳ | 3.257.026.644 đ |
| TIẾT KIỆM balance | 2.000.000.000 đ |
| Tiền mặt balance | 958.553.509 đ |
| PAYONEER balance | 121.426.760 đ |
| PPMATECH balance | 87.356.178 đ |
| LUUANHHONG balance | 72.022.895 đ |
| Thu danh mục "Thu tiền IAP - 5113" | 71.877.283.560 đ |
| Dòng tiền thuần T1-2026 (category pivot) | +15.769.632.060 đ |
| Dòng tiền thuần T2-2026 (category pivot) | +17.312.278.880 đ |
| Dòng tiền thuần T3-2026 (category pivot) | +21.611.622.400 đ |
| Dòng tiền thuần T4-2026 (category pivot) | +17.183.750.220 đ |
