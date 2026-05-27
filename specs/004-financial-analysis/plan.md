# Implementation Plan: Financial Analysis

Derived from HCW platform survey (2026-05-19). See research.md + data-model.md for full context.

---

## 1. Tài liệu Kỹ thuật (Technical Document)

### 1.1 Kiến trúc tổng quan

```
Frontend (React/Vite/TS)
  └── FinancialAnalysisPage
        ├── Tab: PLForecastTab          ← Dự báo P&L
        ├── Tab: PLDashboardTab         ← Dashboard P&L
        ├── Tab: BreakEvenTab           ← Điểm Hòa Vốn
        └── Tab: ScenarioSimulatorTab   ← Giả định Tài chính

Backend (FastAPI)
  └── /api/financial/
        ├── plans/            ← CRUD kế hoạch
        ├── plans/{id}/lines/ ← CRUD dòng kế hoạch
        ├── pl/               ← Computed P&L (plan + actual)
        ├── dashboard/        ← KPI tổng hợp + chart data
        ├── breakeven/        ← BEP + MOS + sensitivity
        ├── scenario/         ← Scenario computation (stateless)
        └── account-mappings/ ← CRUD account mapping
```

### 1.2 API Endpoints

#### Plans

| Method | Path | Mô tả |
|--------|------|-------|
| GET | `/api/financial/plans?year=2026` | Lấy plan theo năm (tạo mới nếu chưa có) |
| PUT | `/api/financial/plans/{plan_id}` | Cập nhật tax_rate, year |
| DELETE | `/api/financial/plans/{plan_id}` | Xóa toàn bộ plan (nút "Xóa") |

#### Plan Lines

| Method | Path | Mô tả |
|--------|------|-------|
| GET | `/api/financial/plans/{plan_id}/lines` | Lấy tất cả dòng kế hoạch |
| POST | `/api/financial/plans/{plan_id}/lines` | Thêm dòng mới (nút `+` trên section) |
| PATCH | `/api/financial/plans/{plan_id}/lines/{line_id}` | Sửa tên, cost_type, input_method, giá trị tháng |
| DELETE | `/api/financial/plans/{plan_id}/lines/{line_id}` | Xóa dòng (icon ✕) |
| PUT | `/api/financial/plans/{plan_id}/lines/batch` | Lưu toàn bộ (nút "Lưu") |

#### P&L Computed

| Method | Path | Mô tả |
|--------|------|-------|
| GET | `/api/financial/pl?plan_id={id}` | Full P&L 12 tháng (plan + actual merged) |
| POST | `/api/financial/pl/refresh?plan_id={id}` | Trigger SQL Server refresh (nút "Làm Mới") |

Response shape `PLResponse`:
```json
{
  "plan_id": "uuid",
  "year": 2026,
  "tax_rate": 20.0,
  "sections": [
    {
      "code": "REVENUE",
      "label_vi": "DOANH THU",
      "sort_order": 1,
      "lines": [
        {
          "line_id": "uuid",
          "name": "Doanh thu IAP",
          "cost_type": "variable",
          "input_method": "pct_revenue",
          "months": [
            {
              "month": 1,
              "plan_value": 5000000000,
              "plan_pct_revenue": null,
              "actual_value": 4000000000,
              "delta": -1000000000
            }
            // ... months 2–12
          ]
        }
      ],
      "subtotal": {
        "months": [
          { "month": 1, "plan": 5000000000, "actual": 4000000000 }
        ]
      }
    }
  ],
  "computed": {
    "gross_profit":  { "months": [...] },
    "gross_margin":  { "months": [...] },
    "ebit":          { "months": [...] },
    "ebt":           { "months": [...] },
    "tax":           { "months": [...] },
    "net_profit":    { "months": [...] },
    "net_margin":    { "months": [...] }
  }
}
```

#### Dashboard

| Method | Path | Mô tả |
|--------|------|-------|
| GET | `/api/financial/dashboard?plan_id={id}&months=1,2,...,12` | KPI + chart data cho selected months |

Response shape `DashboardResponse`:
```json
{
  "kpis": {
    "revenue":       { "plan": 60700000000, "actual": 51400000000, "pct": 84.7 },
    "cogs":          { "plan": ..., "actual": ..., "pct": ... },
    "gross_profit":  { "plan": ..., "actual": ..., "pct": ... },
    "opex":          { "plan": ..., "actual": ..., "pct": ... },
    "ebt":           { "plan": ..., "actual": ..., "pct": ... },
    "net_profit":    { "plan": ..., "actual": ..., "pct": ... }
  },
  "charts": {
    "revenue_vs_profit": {
      "months": [
        { "month": 1, "revenue_plan": ..., "revenue_actual": ...,
          "net_profit_plan": ..., "net_profit_actual": ... }
      ]
    },
    "margin_trends": {
      "months": [
        { "month": 1,
          "gross_margin_plan": 49.0, "gross_margin_actual": 72.0,
          "net_margin_plan": 29.4,   "net_margin_actual": 45.4 }
      ]
    },
    "revenue_composition": {
      "months": [
        { "month": 1,
          "pct_cogs": 51.0, "pct_opex": 14.9,
          "pct_tax_other": 7.4, "pct_net_profit": 29.4 }
      ]
    },
    "opex_breakdown": [
      { "name": "Chi phí marketing", "amount": ..., "pct": 18.8 }
    ]
  }
}
```

#### Break-Even

| Method | Path | Mô tả |
|--------|------|-------|
| GET | `/api/financial/breakeven?plan_id={id}&year=2026` | Full BEP analysis |

Response: `BreakEvenResult` (xem data-model.md §2.4)

#### Scenario (stateless computation)

| Method | Path | Mô tả |
|--------|------|-------|
| POST | `/api/financial/scenario/compute` | Compute scenario on-the-fly (không lưu DB) |

Request body:
```json
{
  "plan_id": "uuid",
  "base_type": "plan",
  "adj_revenue_pct": 0.0,
  "adj_cogs_pct": 0.0,
  "adj_opex_pct": 0.0,
  "adj_fin_income_pct": 0.0,
  "adj_fin_expense_pct": 0.0
}
```

Response: `ScenarioResult` (xem data-model.md §2.5)

#### Account Mappings

| Method | Path | Mô tả |
|--------|------|-------|
| GET | `/api/financial/account-mappings` | Lấy mappings của tenant |
| POST | `/api/financial/account-mappings` | Thêm mapping |
| DELETE | `/api/financial/account-mappings/{id}` | Xóa mapping |

---

### 1.3 Backend Dataset Handlers

Theo kiến trúc report-definitions hiện có, các dataset handlers:

```
app/datasets/financial/
  ├── pl_plan.py          ← Đọc financial_plan_lines, resolve %DT → VND
  ├── pl_actual.py        ← Đọc SQL Server qua account_mappings
  ├── pl_merged.py        ← Merge plan + actual → PLResponse
  ├── dashboard.py        ← Aggregate cho Dashboard KPIs + charts
  ├── breakeven.py        ← Tính BEP, MOS, FC/VC breakdown, sensitivity
  └── scenario.py         ← Stateless scenario computation
```

**`pl_actual.py`** — kết nối SQL Server read-only:
```python
def fetch_actual_by_section(
    tenant_id: UUID,
    section_code: str,
    year: int,
    db_sqlserver          # pyodbc connection từ datasource
) -> dict[int, Decimal]:  # month → amount
    mappings = get_account_mappings(tenant_id, section_code)
    account_codes = [m.account_code for m in mappings]
    # Read-only query — KETOAN2026 tên bảng cần confirm
    ...
```

**`breakeven.py`** — công thức:
```python
def compute_bep(plan_lines, actual_revenue) -> BreakEvenResult:
    fc_lines = [l for l in plan_lines if l.cost_type == 'fixed']
    vc_lines = [l for l in plan_lines if l.cost_type == 'variable']

    fc_annual = sum(sum(l.month_values()) for l in fc_lines)
    revenue_annual = sum(plan_revenue_by_month.values())
    vc_annual = sum(
        (l.pct / 100 * revenue_annual if l.input_method == 'pct_revenue'
         else sum(l.month_values()))
        for l in vc_lines
    )
    vc_ratio = vc_annual / revenue_annual if revenue_annual else 0
    bep = fc_annual / (1 - vc_ratio) if vc_ratio < 1 else None
    mos = (actual_revenue - bep) / actual_revenue * 100 if bep else None
    ...
```

---

### 1.4 Frontend Component Tree

```
FinancialAnalysisPage
├── FinancialHeader
│     ├── YearSelector          (dropdown, Năm 2026)
│     ├── TaxRateInput          (numeric input, "Thuế: 20 %")
│     └── ActionButtons         (Xóa · Làm Mới · Lưu) — chỉ ở PLForecast
│
├── TabNav                      (4 tabs, icons)
│
├── PLForecastTab
│     ├── PLTable               (scrollable grid)
│     │     ├── PLTableHeader   (sticky, Danh mục + 12 tháng)
│     │     ├── SectionRow      (DOANH THU, etc. + AddLineButton)
│     │     ├── DetailRow       (name + badges + 12 editable cells)
│     │     │     ├── RowNameCell     (inline edit on hover)
│     │     │     ├── CostTypeBadge   (BD/CD)
│     │     │     ├── InputMethodBadge (%DT/Số)
│     │     │     └── MonthCell × 12  (click → inline input)
│     │     ├── SubtotalRow     (TỔNG..., sum of DetailRows)
│     │     ├── ComputedRow     (= LN GỘP, = EBIT, = EBT, = LN RÒNG)
│     │     └── RatioRow        (% Tỷ suất, KH% + TD%)
│     └── PLTableFooter         (horizontal scrollbar)
│
├── PLDashboardTab
│     ├── MonthToggleBar        (T1–T12 multi-select)
│     ├── KPISummaryRow         (6 KPICard)
│     │     └── KPICard         (label + plan_value + actual + pct)
│     └── ChartGrid (2×2)
│           ├── RevenueVsProfitChart  (Bar+Line, recharts/ApexCharts)
│           ├── MarginTrendsChart     (Multi-line)
│           ├── RevenueCompositionChart (100% Horizontal Stacked Bar)
│           └── OPEXBreakdownChart    (Donut)
│
├── BreakEvenTab
│     ├── BEPSummaryCards       (3 cards: BEP Revenue, FC, VC)
│     ├── BEPStatusBanner       (ĐÃ VƯỢT / CHƯA ĐẠT + MOS card)
│     ├── CumulativeSection     (I. table + bar+line chart)
│     ├── FCBreakdownSection    (II. donut + table)
│     ├── VCBreakdownSection    (III. donut + table)
│     └── SensitivitySection    (IV. clickable table + linear chart)
│
└── ScenarioSimulatorTab
      ├── ScenarioBaseToggle    (Kế hoạch | Thực đạt | Khôi phục)
      ├── ScenarioKPIGrid       (2×4 KPI cards: current vs base)
      ├── ScenarioCharts        (2 charts: Profitability + Cost & BEP)
      └── SliderPanel           (5 sliders: Revenue, COGS, OPEX, FinIncome, FinExp)
            └── ScenarioSlider × 5
                  ├── SliderLabel + ColorDot
                  ├── PctDisplay (e.g. "0% ↓")
                  ├── ValueDisplay (e.g. "→ 60.7B")
                  └── RangeInput (type="range", step=1, min=-50, max=50)
```

### 1.5 Frontend State Management

Theo pattern hiện có (không dùng Redux, dùng React state + context):

```typescript
// usePLPlan.ts — Tab Dự báo P&L
const { plan, lines, isDirty, isLoading } = usePLPlan(year);
// isDirty = true khi có thay đổi chưa lưu → enable nút Lưu

// Inline edit: local optimistic update, batch save on "Lưu"
const updateCell = (lineId, month, value) => {
  // update local state → mark isDirty
};
const savePlan = async () => {
  // PUT /api/financial/plans/{id}/lines/batch
};
const refreshActual = async () => {
  // POST /api/financial/pl/refresh → invalidate cache
};

// useDashboard.ts — Tab Dashboard P&L
const { kpis, charts } = useDashboard(planId, selectedMonths);
// selectedMonths: number[] từ MonthToggleBar

// useBreakEven.ts — Tab Điểm Hòa Vốn
const { bep, sensitivity, selectedScenario, setSelectedScenario } = useBreakEven(planId);

// useScenario.ts — Tab Giả định Tài chính
const { result, adjustments, setAdjustment, resetAll, baseType, setBaseType } = useScenario(planId);
// adjustments: { revenue: 0, cogs: 0, opex: 0, fin_income: 0, fin_expense: 0 }
// Debounce slider onChange → POST /api/financial/scenario/compute
```

### 1.6 Chart Library

HCW dùng charts phức tạp (combo bar+line, donut, 100% stacked, multi-line, scatter/linear).

Khuyến nghị: **Recharts** (nếu stack hiện tại dùng) hoặc **ApexCharts**.

Chart types cần implement:

| Chart | Type | Library Component |
|-------|------|-------------------|
| Revenue vs Profit | Bar + Line combo | `<ComposedChart>` (Recharts) |
| Margin Trends | Multi-line | `<LineChart>` |
| Revenue Composition | 100% Stacked Bar | `<BarChart layout="vertical" stackId>` |
| OPEX Breakdown | Donut | `<PieChart innerRadius>` |
| BEP Cumulative | Bar + horizontal Line | `<ComposedChart>` |
| BEP FC Breakdown | Donut | `<PieChart innerRadius>` |
| BEP VC Breakdown | Donut | `<PieChart innerRadius>` |
| BEP Sensitivity Linear | Multi-line scatter | `<LineChart>` |
| Scenario Profitability | Grouped Bar | `<BarChart>` |
| Scenario Cost & BEP | Grouped Bar + Dual-axis | `<ComposedChart>` |

---

### 2. Backend Dataset Handlers (tham chiếu plan cũ)

```
app/datasets/financial/
  pl_plan.py
  pl_actual.py
  pl_merged.py       ← PLResponse
  dashboard.py       ← DashboardResponse
  breakeven.py       ← BreakEvenResult
  scenario.py        ← ScenarioResult (stateless)
```

---

### 3. UX Reference Screenshots

Screenshots chụp từ HCW (2026-05-13) nằm tại:
```
hcw-page-survey/financial-2026-05-13-*.png
```

Tài liệu nghiệp vụ đầy đủ: `specs/004-financial-analysis/research.md`
Data model đầy đủ: `specs/004-financial-analysis/data-model.md`
