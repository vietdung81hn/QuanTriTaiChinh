# Spec 006 — Marketing Analytics Dashboard

## Problem

Công ty quản lý danh mục 53 iOS/Android apps (IAP thuần + Hybrid). Toàn bộ dữ liệu đang track trong Excel 27 sheets (`Marketting.xlsx`), bao gồm doanh thu thực tế vs kế hoạch, chi phí marketing, % đạt KPI, và các kịch bản tăng trưởng.

Excel không cung cấp:
- Visualizations tự động và realtime
- Phân tích portfolio tập trung (BCG, top performers, declining apps)
- Đánh giá chiến dịch đang chạy
- Dự báo doanh thu với kịch bản

## Goal

Xây dựng module Marketing Analytics trong SaaS platform cho phép:
1. **Xem tổng quan danh mục** — BCG matrix, top apps, plan vs actual theo portfolio
2. **Phân tích từng app** — plan vs actual chi tiết, ROMI, trend
3. **Đánh giá chiến dịch** — Gantt timeline, hiệu quả chi phí, status tracking
4. **Dự báo doanh thu** — ETS forecast + 3 kịch bản (an toàn / nhẹ / mạnh)

## Scope

**In scope:**
- 4 tabs dashboard: Portfolio Overview, App Performance, Campaign Evaluation, Forecast & Scenarios
- CLI import từ Marketting.xlsx → PostgreSQL (bootstrap historical data)
- UI form để nhập/cập nhật dữ liệu hàng tháng
- Forecast dùng Exponential Smoothing (ETS) từ `statsmodels`
- BCG Matrix classification tự động

**Out of scope:**
- Tích hợp App Store Connect API / Google Play API (giai đoạn sau)
- DAU/MAU tracking (cần SDK bên ngoài)
- Cohort retention analysis
- Email notifications / alerts
- Export PDF

## User Stories

**US-001** — Xem tổng quan portfolio: Là quản lý, tôi muốn xem 1 màn hình tổng hợp: tổng doanh thu tháng này vs KH, số app đạt KPI, BCG matrix, top 10 app — để nắm tình hình nhanh.

**US-002** — Phân tích app cụ thể: Là PM, tôi muốn chọn app CPK và xem plan vs actual 12 tháng, chi phí marketing, ROMI, trend — để quyết định có nên tiếp tục đầu tư không.

**US-003** — Theo dõi chiến dịch: Là marketing lead, tôi muốn nhìn thấy tất cả chiến dịch đang chạy, Gantt timeline, % ngân sách đã tiêu vs % doanh thu đạt — để prioritize theo dõi.

**US-004** — Dự báo doanh thu: Là CFO, tôi muốn xem dự báo doanh thu 7 tháng tới (Jun–Dec 2026) theo 3 kịch bản — để lập kế hoạch tài chính.

**US-005** — Nhập dữ liệu tháng mới: Là analyst, tôi muốn nhập doanh thu + chi phí tháng vừa rồi cho từng app — để cập nhật báo cáo.

## Constraints

- Dữ liệu marketing là internal (không từ SQL Server khách hàng)
- Phải tuân thủ tenant isolation (RLS) dù hiện tại 1 tenant
- Không có DAU/MAU → không tính ARPDAU; chỉ tính ROMI = revenue/spend
- Forecast chỉ áp dụng được cho app có >= 12 tháng dữ liệu lịch sử
- Recharts là thư viện chart duy nhất (không thêm D3, Chart.js)

## KPIs & Metrics Definitions

| Metric | Công thức | Ngưỡng |
|---|---|---|
| % Đạt KPI | actual_revenue / plan_revenue × 100 | ≥95% = xanh, 80–95% = vàng, <80% = đỏ |
| ROMI | revenue_actual / spend_actual | >3x = tốt, 1–3x = trung bình, <1x = kém |
| MoM Growth | (current - prev) / prev × 100 | |
| BCG: Revenue Share | app_revenue / portfolio_revenue × 100 | >5% = cao |
| BCG: Growth Rate | YoY revenue growth % | >10% = cao |
| BCG Class | Revenue Share × Growth Rate matrix | star/cash_cow/question_mark/dog |

## Open Questions

- Khi nào cần thêm Prophet thay ETS? (khi forecast error > 20% trong 3 tháng liên tiếp)
- Có cần track chi phí theo từng kênh (ASA, Google Ads, Meta) hay chỉ tổng? → Giai đoạn này: tổng
