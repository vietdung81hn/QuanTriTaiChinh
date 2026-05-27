# Feature 004: Financial Analysis

## Status

Draft — surveyed from live HCW platform (2026-05-19). Awaiting approval before implementation.

## Scope

Build module **Phân tích tài chính** với 4 tabs:

| Tab | Route slug | Mô tả |
|-----|-----------|-------|
| Dự báo P&L | `pl-forecast` | Spreadsheet nhập kế hoạch 12 tháng, xem thực tế |
| Dashboard P&L | `pl-dashboard` | KPI + 4 charts phân tích plan vs actual |
| Điểm Hòa Vốn | `breakeven` | BEP, MOS, FC/VC breakdown, sensitivity |
| Giả định Tài chính | `scenario` | What-if simulator với 5 sliders |

---

## Requirements

### R1 — P&L Plan (Dự báo P&L)

**R1.1** Mỗi tenant có một financial plan per năm (unique `tenant_id + year`).

**R1.2** Plan gồm các dòng (lines) thuộc 5 sections cố định: REVENUE, COGS, OPEX, FIN_INCOME, FIN_EXPENSE. Thứ tự sections không thay đổi.

**R1.3** User có thể thêm / xóa / đổi tên dòng trong mỗi section. Section headers không xóa được.

**R1.4** Mỗi dòng có hai thuộc tính xác định cách tính:
- `cost_type`: `variable` (BD) hoặc `fixed` (CD)
- `input_method`: `pct_revenue` (%DT) hoặc `absolute` (Số)

**R1.5** Các dòng `pct_revenue`: user nhập % → backend nhân với doanh thu tháng tương ứng ra VND. Hiển thị cả % input và VND result.

**R1.6** 12 ô tháng của mỗi dòng: click → inline `<input type="number">` với giá trị thô. Blur / Enter → cập nhật local state và đánh dấu "dirty".

**R1.7** Nút **Lưu**: persist toàn bộ dirty state lên backend (batch PUT). Nút disable khi không có thay đổi.

**R1.8** Nút **Xóa**: xóa toàn bộ plan năm đó (yêu cầu confirmation). Sau đó tạo plan trống mới.

**R1.9** Nút **Làm Mới**: fetch lại dữ liệu thực tế từ SQL Server (không mất plan).

**R1.10** Cột "Danh mục" sticky bên trái. 12 cột tháng cuộn ngang. Dòng tổng và dòng tính toán không edit được.

**R1.11** Dropdown **Năm** và input **Thuế %** ở header. Thuế áp dụng cho tính EBT → Net Profit per tháng. Tax note: "Tính theo từng tháng riêng lẻ."

**R1.12** Các dòng tính toán tự động (không nhập):
- `= LỢI NHUẬN GỘP` = REVENUE − COGS
- `= LN HOẠT ĐỘNG (EBIT)` = LN GỘP − OPEX
- `= THU NHẬP TRƯỚC THUẾ (EBT)` = EBIT + FIN_INCOME − FIN_EXPENSE
- `(-) Thuế TNDN` = EBT × tax_rate%
- `= LỢI NHUẬN RÒNG` = EBT − Thuế

**R1.13** Dòng tỷ suất (ratio rows): hiển thị `KH: xx.x%` và `TD: xx.x%` (plan % vs actual %).

**R1.14** Delta cell: mỗi ô detail row có thêm dòng `± delta` so sánh actual vs plan (format: `+4.0B`, `-2.4B`).

---

### R2 — Dashboard P&L

**R2.1** Toggle T1–T12 cho phép chọn lũy kế đến tháng bất kỳ (mặc định: tất cả 12 tháng).

**R2.2** 6 KPI cards: DOANH THU, GIÁ VỐN (COGS), LỢI NHUẬN GỘP, CHI PHÍ HOẠT ĐỘNG, LỢI NHUẬN TRƯỚC THUẾ, LỢI NHUẬN RÒNG. Mỗi card: plan value + actual (TT) + % đạt.

**R2.3** CHI PHÍ HOẠT ĐỘNG card hiển thị màu đỏ khi actual > plan (over budget).

**R2.4** 4 charts (xem chi tiết trong plan.md §1.4):
- Bar+Line: Revenue vs Net Profit (plan + actual, 12 tháng)
- Multi-line: Margin % trends (gross + net, plan + actual)
- 100% Stacked Horizontal Bar: Revenue composition per month (COGS / OPEX / Tax / Net Profit)
- Donut: OPEX budget breakdown by line item

---

### R3 — Điểm Hòa Vốn (Break-Even)

**R3.1** BEP tính theo công thức: `BEP = FC_annual / (1 − VC_ratio)` trong đó:
- `FC_annual` = tổng annual của các dòng `cost_type = fixed`
- `VC_ratio` = tổng variable costs / total plan revenue (annual)

**R3.2** MOS (Margin of Safety): `MOS% = (actual_revenue_ytd − BEP) / actual_revenue_ytd × 100`

**R3.3** Banner trạng thái: xanh "ĐÃ VƯỢT" khi actual YTD ≥ BEP, đỏ "CHƯA ĐẠT" khi ngược lại.

**R3.4** Section I: bảng lũy kế T1–T12 (doanh số lũy kế vs BEP constant) + chart bar+line.

**R3.5** Section II: FC breakdown donut + bảng chi tiết (% tỷ trọng từng hạng mục FC).

**R3.6** Section III: VC breakdown tại mức BEP revenue + donut hiển thị VC ratio %.

**R3.7** Section IV: Sensitivity analysis 7 kịch bản FC (−30% đến +30%, bước 10%). Click dòng → chart linear cập nhật hiển thị kịch bản được chọn.

---

### R4 — Giả định Tài chính (Scenario Simulator)

**R4.1** Toggle base: "Kế hoạch" (dùng plan values) hoặc "Thực đạt" (dùng actual values).

**R4.2** 5 sliders điều chỉnh % thay đổi:
1. Doanh Thu
2. Giá Vốn Hàng Bán (COGS)
3. Chi Phí Hoạt Động (OPEX)
4. Thu Nhập Tài Chính
5. Chi Phí Tài Chính

**R4.3** Khi kéo slider → debounce 300ms → gọi `/api/financial/scenario/compute` → cập nhật KPI cards và 2 charts realtime.

**R4.4** Nút "Khôi phục": reset tất cả sliders về 0%.

**R4.5** 8 KPI cards so sánh scenario vs base: LN Gộp, Biên LN Gộp, LN Ròng, Biên LN Ròng, Tổng FC, Tổng VC, BEP, BEV tháng.

**R4.6** 2 charts cập nhật realtime: Profitability (grouped bar Base vs Scenario) + Cost & BEP (grouped bar + dual axis).

**R4.7** Scenario simulator MVP là frontend-compute hoặc stateless backend call — không persist vào DB trừ khi có approval riêng.

---

### R5 — Non-functional

**R5.1** Tất cả data scoped by tenant — RLS enforced qua PostgreSQL policies.

**R5.2** SQL Server queries là read-only (`db_datareader`). Không có write path.

**R5.3** Số VND format: `x.xxx.xxx.xxx đ` (dấu chấm nghìn, ký hiệu đ). Abbreviation: B (tỷ), M (triệu).

**R5.4** Tất cả mutating endpoints trên `/api/financial/` phải có CSRF token.

**R5.5** User phải có permission `financial_analysis:view` để xem, `financial_analysis:edit` để nhập plan.

---

## Open Questions

1. **Account mappings**: Tài khoản SQL Server nào map vào REVENUE / COGS / OPEX / FIN_INCOME / FIN_EXPENSE? (Cần DBA hoặc kế toán xác nhận từ 15 modules, 467 tables)
2. **Tax source**: Thuế 20% là metadata user nhập per-plan hay cấu hình tenant?
3. **Scenario persistence**: MVP có lưu scenarios không?
4. **Plan versioning**: Một năm có 1 plan hay nhiều version/draft?
5. **Actual data cache**: SQL Server data cache bao lâu? Refresh manual (nút "Làm Mới") hay tự động?
6. **Multi-year history**: Hỗ trợ xem P&L năm cũ không?

---

## References

- Tài liệu nghiệp vụ đầy đủ: `specs/004-financial-analysis/research.md`
- Data model: `specs/004-financial-analysis/data-model.md`
- Kế hoạch kỹ thuật + API: `specs/004-financial-analysis/plan.md`
- Screenshots HCW: `hcw-page-survey/financial-2026-05-13-*.png`
