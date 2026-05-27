# Research — Feature 006: Marketing Analytics

## Phân Tích Marketting.xlsx

### Cấu trúc dữ liệu

**27 sheets** với 3 loại chính:
1. **Operational sheets (T4, T5)**: Dữ liệu live cập nhật bi-weekly
2. **KPI sheets**: Tracking % đạt mục tiêu theo kỳ
3. **Scenario sheets**: 16 phiên bản kế hoạch (Safe / Grow nhẹ / Grow Mạnh + nhiều draft)

**53 apps** phân thành:
- IAP Thuần (20 apps): Doanh thu 100% từ in-app purchase
- Hybrid (25 apps): IAP + Ad revenue
- Old (1 app): Legacy — doanh thu cao nhất (12.3M YTD 2026)
- New (1): Đang thử nghiệm
- Bỏ (6): Đã ngưng

**Dữ liệu có từ**: Jan 2023 — Dec 2026 (48 tháng, 40 historical + 8 projected)

### Portfolio Health (May 2026)

```
Tổng YTD (5 tháng): 24,851,690 VND
Top app:     AUTH  ~325k/tháng (stable)
Growth app:  CPK   ~300k (push mạnh)
Declining:   TCSM  -60% so với Jan 2023
Concentration risk: AUTH = ~16% portfolio
```

### Marketing Spend Pattern

Ghi chú từ Excel: "Spent 300k, 50k/tháng" (CPK) → chi mạnh để tăng trưởng
Tracking KPI bằng số ngày đạt plan (không phải % revenue) — cần normalize về revenue %

---

## Chuẩn Ngành: Mobile App Publisher Analytics

### Công ty tham khảo

| Công ty | Mô hình | Dashboard patterns |
|---|---|---|
| **AppLovin** | App portfolio + ad network | Portfolio P&L, EBITDA/app, waterfall charts |
| **ironSource (Unity)** | Hybrid monetization | Fill rate, eCPM, blended ARPU |
| **Liftoff** | UA platform | ROAS, D7 retention, CPI |
| **VNG Corporation** | Vietnamese game publisher | Daily tracking, SEA market segmentation |
| **ONESOFT** | Vietnamese mobile publisher | Hyper-local content, daily review cycles |

### KPIs chuẩn ngành

**Revenue:**
- ARPU (Average Revenue Per User): không áp dụng vì không có DAU data
- **ROMI** = Revenue / Marketing Spend (primary efficiency metric)
- Net Revenue = Gross – App Store commission (30% Apple, 15-30% Google)

**Portfolio Management:**
- **BCG Matrix**: Revenue Share × YoY Growth Rate → Stars/Cash Cows/Question Marks/Dogs
- **HHI (Herfindahl Index)**: đo độ tập trung revenue (AUTH = 16% → concentration risk)
- Revenue diversification: target no single app > 20%

**KPI Achievement:**
- ≥95%: On Track (xanh)
- 80–95%: Warning (vàng)
- <80%: Behind (đỏ)
- >110%: Exceeded (xanh đậm/xanh ngọc)

### Benchmark SEA Mobile Market (Q1 2025)

- Southeast Asia: 1.93 tỷ new game installs (Q1 2025, 2nd globally)
- Vietnam: Growing fast — AMOBEAR, ONESOFT dẫn đầu download growth
- Indonesia: 29.45% thị phần SEA (traffic engine cho rapid testing)
- Thailand: IAP monetization top ($162M Q1 2025)
- Trend: Publishers chuyển từ weekly reviews → daily tracking cycles

---

## Forecasting Models

### So sánh các models

| Model | Phù hợp | Yêu cầu | Accuracy |
|---|---|---|---|
| **ETS (Holt-Winters)** | App mature, trend + seasonality | ≥12 tháng | Tốt cho stable apps |
| **ARIMA** | App ổn định, stationary | ≥24 tháng | Tốt cho short-term |
| **Prophet (Meta)** | App với holiday/seasonal effects | ≥24 tháng | Tốt nhất cho seasonality |
| **LSTM** | Non-linear growth phases | ≥36 tháng | Tốt nhất nhưng phức tạp |

**Lựa chọn cho project này:**
- Default: **ETS (statsmodels)** — đã có sẵn, đủ tốt cho portfolio hiện tại
- Fallback cho app <12 tháng: Linear trend extrapolation
- Future upgrade: Prophet khi cần model seasonality tốt hơn

### Scenario Multipliers (calibrated từ Excel data)

| Kịch bản | Multiplier | Căn cứ |
|---|---|---|
| An toàn | ×0.90 | Sheet "Ver 1 - An toàn" — conservative assumptions |
| Tăng trưởng nhẹ | ×1.10 | Sheet "Ver 2 - Grow nhẹ" |
| Tăng trưởng mạnh | ×1.25 | Sheet "Ver 3 - Grow Mạnh" |
| Cơ sở (ETS output) | ×1.00 | Pure model forecast |

---

## Dashboard Design Best Practices

### Patterns từ Amplitude, AppsFlyer, Mixpanel

1. **Traffic-light KPI cards**: Màu tự động theo ngưỡng (không dùng static colors)
2. **BCG Bubble Chart**: X=Growth Rate, Y=Revenue Share, Size=Revenue absolute
3. **Waterfall chart**: Breakdown plan vs actual attribution (tăng/giảm từng app)
4. **Gantt timeline**: Chiến dịch theo thời gian — dễ thấy overlap và gaps
5. **Combo bar+line**: Bars = Plan (xám nhạt) + Actual (xanh), Line = % Đạt

### Layout principles

- **F-pattern reading**: KPI cards hàng đầu, charts phía dưới
- **Drill-down**: Portfolio → App → Campaign (không flat)
- **Context numbers**: Luôn hiện delta (absolute + %) bên cạnh metric
- **Mobile**: Tab layout → accordion cho màn nhỏ

---

## Technical Findings

### statsmodels ETS

```python
from statsmodels.tsa.holtwinters import ExponentialSmoothing

model = ExponentialSmoothing(
    revenue_series,
    trend='add',        # additive trend
    seasonal='add',     # additive seasonality  
    seasonal_periods=12 # yearly cycle
)
fit = model.fit()
forecast = fit.forecast(periods)
```

**Confidence interval** (80%):
```python
simulation = fit.simulate(periods, repetitions=1000, random_errors='bootstrap')
lower = simulation.quantile(0.10, axis=1)
upper = simulation.quantile(0.90, axis=1)
```

### Recharts components mapping

| Dashboard element | Recharts component |
|---|---|
| Plan vs Actual bar+line | `ComposedChart` + `Bar` + `Line` |
| BCG Matrix | `ScatterChart` + `Scatter` (size via `r` attribute) |
| Forecast area + band | `ComposedChart` + `Area` (fillOpacity 0.2) + `Line` |
| Top 10 horizontal bar | `BarChart` layout="vertical" |
| Stacked revenue mix | `AreaChart` + multiple `Area` stacked |
| Campaign Gantt | Custom via `BarChart` + custom tick rendering |
| Tornado chart | `BarChart` layout="vertical" + negative values |
