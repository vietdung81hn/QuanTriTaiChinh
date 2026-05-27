# Quickstart: Debt Reports

## Manual QA checklist (run after Phase 9)

### Tab Bảng

1. Open `/debt` → default tab is Bảng.
2. Confirm 3 KPI cards render: Tổng phải thu | Tổng phải trả | Công nợ ròng.
3. Confirm table header shows all 16 data columns (Ngày tạo through Note) plus Hành động.
4. Confirm "Sau DC" column shows `—` for all rows.
5. Filter "Đang nợ" → only rows with Còn lại > 0 visible.
6. Filter by a customer name → KPI cards update to reflect filtered set.
7. Change month → table and KPIs recalculate.
8. Apply a date range that returns no results → empty state "Chưa có công nợ nào" appears, KPIs show 0 đ.

### Tab Dashboard

1. Switch to Dashboard tab.
2. Confirm period banner "Kỳ phân tích: Năm 2026" visible.
3. Confirm 8 KPI cards in 2 rows (4 phải thu + 4 phải trả).
4. Confirm hero banner (purple) shows Công nợ ròng = closing_receivable - closing_payable.
5. Confirm "Dư Nợ Phải Thu Theo Khách Hàng" table has 9 columns.
6. Confirm "Sau điều chỉnh" column shows `—`.
7. Confirm Tỷ trọng column sums to ~100%.
8. Change year → all KPIs and table recalculate.

### Tab Lịch Công Nợ

1. Switch to Lịch Công Nợ tab.
2. Confirm 4 KPI cards (Dự kiến Thu / Chi / Thuần / Quá hạn count).
3. Confirm "Quá hạn chưa thu/trả" shows a number, not a currency amount.
4. Confirm calendar grid shows CN T2 T3 T4 T5 T6 T7 header.
5. Click `>` arrow → advances to next month; click `<` → goes back.
6. Click "Hôm nay" → returns to current month.
7. Switch to "Tuần" view → shows 7-column week grid.
8. Switch filter to "Phải thu" → calendar shows only receivable events.
9. Navigate to a month containing DueDate events → chips appear on correct day cells.
10. Overdue events (DueDate < today, remaining > 0) show in red.

## Reference KPI values (Năm 2026, test tenant)

| Metric | Expected value |
|---|---:|
| Tổng phải thu | 77.669.145.565 đ |
| Tổng phải trả | 0 đ |
| Công nợ ròng | 77.669.145.565 đ |
| Đầu kỳ - Phải thu | 36.628.701.720 đ |
| Phát sinh - Phải thu | 41.040.443.845 đ |
| Đã thu - Trong kỳ | 0 đ |
| Cuối kỳ - Phải thu | 77.669.145.565 đ |
| IAP Apple - MATECH (closing) | 29.848.584.575 đ |
| IAP Apple - TVCAST (closing) | 15.971.181.192 đ |
