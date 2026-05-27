# Implementation Plan — Feature 006: Marketing Analytics

## Architecture Overview

```
Marketting.xlsx
     │
     ▼ (one-time + periodic import)
tools/import_marketing_excel.py
     │
     ▼
PostgreSQL (migration 0006)
  app_portfolio
  app_monthly_performance
  marketing_scenarios / scenario_lines
  marketing_campaigns
     │
     ▼
FastAPI (apps/api/app/)
  models/marketing.py          ← SQLAlchemy models
  routes/marketing.py          ← API endpoints
  services/marketing_forecast.py ← ETS forecast + BCG logic
     │
     ▼ (REST JSON)
React (apps/web/src/pages/marketing/)
  MarketingPage.tsx (4 tabs)
  tabs/PortfolioTab.tsx
  tabs/AppPerformanceTab.tsx
  tabs/CampaignTab.tsx
  tabs/ForecastTab.tsx
```

---

## Phase 1: Database + Import CLI

### Step 1.1 — Alembic migration 0019

File: `apps/api/alembic/versions/0019_marketing_analytics_tables.py`
(Hiện tại migration chain ở 0018 — xem project-state.md)

Tạo 4 tables + indexes + RLS policies (xem data-model.md).

### Step 1.2 — SQLAlchemy models

File: `apps/api/app/models/marketing.py`

4 models: `AppPortfolio`, `AppMonthlyPerformance`, `MarketingScenario`, `ScenarioLine`, `MarketingCampaign`

Không cần relationships lazy-loaded — dùng explicit joins trong queries.

### Step 1.3 — Import CLI

File: `tools/import_marketing_excel.py`

```python
# Usage:
# python tools/import_marketing_excel.py Marketting.xlsx --tenant-id <uuid>

import openpyxl, argparse, asyncpg

CATEGORY_MAP = {
    "1. IAP Thuần": "iap_pure",
    "2. Hybrid": "hybrid",
    "3. Old": "old",
    "4. New": "new",
    "5. Bỏ": "discontinued",
}

# 1. Read T5 sheet (latest operational data)
# 2. Parse rows: code=col_B, category=col_C
# 3. Parse monthly revenue: col_E (Jan2023) → col_AZ (Dec2026)
# 4. Upsert app_portfolio + app_monthly_performance
# 5. Parse scenario sheets → marketing_scenarios + scenario_lines
```

---

## Phase 2: Backend API

### Step 2.1 — API Router

File: `apps/api/app/routes/marketing.py`

**App Portfolio CRUD:**
```
GET  /marketing/apps                  → list với pagination + search
POST /marketing/apps                  → create
PUT  /marketing/apps/{id}             → update
```

**Performance Data:**
```
GET  /marketing/performance           → ?year=&month= → all apps summary
POST /marketing/performance/bulk      → upsert nhiều records (bulk import từ UI)
GET  /marketing/performance/{app_id}  → lịch sử app, all months
PUT  /marketing/performance/{id}      → update 1 record
```

**Campaigns:**
```
GET  /marketing/campaigns             → list, filter by app/status
POST /marketing/campaigns             → create
PUT  /marketing/campaigns/{id}        → update
```

**Analytics (aggregation endpoints):**
```
GET  /marketing/analytics/portfolio   → ?year=&month= → KPI cards + top 10 + BCG data
GET  /marketing/analytics/app/{id}    → ?year= → plan vs actual 12 months + ROMI
```

**Forecast:**
```
GET  /marketing/forecast/{app_id}     → ?periods=7&scenario=base → ETS forecast
GET  /marketing/forecast/portfolio    → portfolio-level aggregated forecast
```

### Step 2.2 — Forecast Service

File: `apps/api/app/services/marketing_forecast.py`

```python
SCENARIO_FACTORS = {'safe': 0.90, 'light_growth': 1.10, 'aggressive': 1.25, 'base': 1.00}

def forecast_app_revenue(app_id, periods=7, scenario='base') -> list[ForecastPoint]:
    # 1. Load lịch sử từ app_monthly_performance (sort by year, month)
    # 2. Nếu < 12 tháng: raise NotEnoughData
    # 3. Fit ETS: trend='add', seasonal='add', seasonal_periods=12
    # 4. Forecast + simulate confidence interval (80%)
    # 5. Apply scenario multiplier
    # 6. Return list[{year, month, value, lower_80, upper_80}]

def classify_bcg(revenue_share_pct: float, yoy_growth_pct: float) -> str:
    high_share = revenue_share_pct > 5
    high_growth = yoy_growth_pct > 10
    if high_share and high_growth: return 'star'
    if high_share and not high_growth: return 'cash_cow'
    if not high_share and high_growth: return 'question_mark'
    return 'dog'
```

### Step 2.3 — Audit Events

Thêm vào `apps/api/app/audit/hooks.py`:
- `marketing_app_created`
- `marketing_performance_bulk_import`
- `marketing_campaign_created`
- `marketing_campaign_status_changed`

---

## Phase 3: Frontend

### Cấu trúc file

```
apps/web/src/pages/marketing/
  MarketingPage.tsx
  tabs/
    PortfolioTab.tsx
    AppPerformanceTab.tsx
    CampaignTab.tsx
    ForecastTab.tsx
  components/
    BcgMatrix.tsx          — ScatterChart, size prop từ revenue
    PlanActualChart.tsx    — ComposedChart, tái dùng ở Tab 1 và 2
    GanttTimeline.tsx      — BarChart layout=vertical + custom rendering
    ForecastBand.tsx       — ComposedChart + Area bands
    KpiStatusBadge.tsx     — badge xanh/vàng/đỏ
    AppSelector.tsx        — Combobox chọn app
  hooks/
    usePortfolioAnalytics.ts
    useAppPerformance.ts
    useForecast.ts
```

### Tab 1: Portfolio Overview

**KPI Cards (6):** Tổng DT | vs KH % | App Đạt KPI | MoM Growth | Chi MKT | ROMI  
**BCG Matrix:** `ScatterChart` — X=yoy_growth, Y=revenue_share, r=sqrt(revenue), màu theo BCG class  
**Top 10 Apps:** `BarChart` layout="vertical", click → navigate đến Tab 2  
**Plan vs Actual:** `ComposedChart` — 12 tháng, bars xám+xanh, line % đạt  
**Revenue Mix:** `AreaChart` stacked — IAP / Hybrid / Old / New

### Tab 2: App Performance

**App selector** + period selector  
**KPI Row (8):** DT KH | DT Thực | % Đạt | Chi KH | Chi Thực | ROMI | MoM | Status  
**Revenue Chart:** `ComposedChart` plan/actual 12 tháng  
**Spend Chart:** `ComposedChart` spend plan/actual  
**Monthly Table:** sortable, copy-paste friendly  
**Trend box:** last 3 months vs prior 3 months delta

### Tab 3: Campaign Evaluation

**Summary Cards (5):** Đang Chạy | Đúng KH | Cần Theo Dõi | Hoàn Thành | Ngừng  
**Gantt Timeline:** BarChart layout=vertical, grouped by app, color by status  
**Efficiency Scatter:** ScatterChart X=budget_utilization, Y=revenue_achievement, r=budget  
**Campaign Table:** sortable, inline status update

### Tab 4: Forecast & Scenarios

**App/Portfolio selector**  
**Scenario radio:** An toàn / Tăng trưởng nhẹ / Tăng trưởng mạnh  
**Forecast Chart:** ComposedChart — Area (history), Area bands (confidence), Lines (3 scenarios)  
**Monthly Forecast Table:** side-by-side columns per scenario  
**Tornado Chart:** sensitivity BarChart horizontal với negative values

---

## Integration Points

- Route registered in `apps/api/app/main.py` (include_router)
- Navigation added to `apps/web/src/AppShell.tsx` sidebar
- RBAC: permission `marketing:read` + `marketing:write` (thêm vào seed data)
- OpenAPI spec updated: `packages/contracts/openapi/product-foundation.yaml`

---

## Dependencies

**Backend (mới):**
- `openpyxl` — parse Excel (thêm vào `pyproject.toml`)
- `statsmodels` — ETS forecast (thêm vào `pyproject.toml`)

**Frontend:** Không thêm mới — dùng Recharts (đã có)
