# Tasks — Feature 006: Marketing Analytics

Legend: `[ ]` = todo, `[x]` = verified complete

---

## Phase 1: Database + Import CLI

### T001 — Alembic migration 0019
- [x] T001 — `apps/api/alembic/versions/0019_marketing_analytics_tables.py` ✅ Created
  - 5 tables: app_portfolio, app_monthly_performance, marketing_scenarios, scenario_lines, marketing_campaigns
  - Indexes + CHECK + UNIQUE constraints
  - RLS policies (TENANT_EXPR pattern, cùng style migration 0014)
  - Seed permissions: marketing.view + marketing.edit
  - Downgrade sạch
  - Verify còn lại: `alembic upgrade head` với DB running

### T002 — SQLAlchemy models
- [x] T002 — `apps/api/app/marketing/models.py` ✅ Created
  - 5 models: AppPortfolio, AppMonthlyPerformance, MarketingScenario, ScenarioLine, MarketingCampaign
  - UuidPkMixin + TimestampMixin (trừ MarketingScenario + ScenarioLine)
  - Syntax check: PASS

### T003 — Import CLI
- [x] T003 — `tools/import_marketing_excel.py` ✅ Verified
  - Parse sheet T5 → 48 apps (1 row code='#' skipped — garbage row)
  - 2304 monthly records upserted
  - 3 scenarios × 1584 lines each → 4752 scenario_lines total
  - Tenant: f40125a4-6b67-416c-8e69-427850a9f7a6 (MATECH MOBILE)

---

## Phase 2: Backend API

### T004 — App Portfolio CRUD
- [x] T004 — `GET/POST/PUT /marketing/apps` ✅ Implemented in `apps/api/app/marketing/routes.py`
  - Schemas: AppPortfolioCreate, AppPortfolioUpdate, AppPortfolioOut in `schemas.py`
  - Tenant context via _get_tid() dependency
  - Verify: `pytest tests/marketing/test_apps.py`

### T005 — Performance Data endpoints
- [x] T005 — `GET/POST /marketing/performance`, `PUT /marketing/performance/{id}` ✅ Implemented
  - Bulk upsert: `/performance/bulk`
  - Computed fields: kpi_pct, romi, kpi_status (inline)
  - Verify: `pytest tests/marketing/test_performance.py`

### T006 — Campaign CRUD
- [x] T006 — `GET/POST/PUT /marketing/campaigns` ✅ Implemented
  - Join với AppPortfolio để trả app_code
  - Verify: `pytest tests/marketing/test_campaigns.py`

### T007 — Analytics aggregation
- [x] T007 — `GET /marketing/analytics/portfolio` + `GET /marketing/analytics/app/{id}` ✅ Implemented
  - Portfolio: service.py `get_portfolio_overview()` — BCG, top 10, revenue mix, KPI cards
  - App: service.py `get_app_analytics()` — plan vs actual 12 tháng, trend 3m vs 3m
  - Verify: manual test với Postman sau khi import data

### T008 — Forecast service
- [x] T008 — `apps/api/app/marketing/forecast.py` ✅ Created
  - ETS với trend='add', seasonal='add', seasonal_periods=12
  - Bootstrap confidence interval (80%) via simulate()
  - Scenario multipliers: safe/light_growth/aggressive/base
  - Fallback: nếu < 24 tháng → bỏ seasonal
  - `classify_bcg()`, `kpi_status()` utilities
  - Verify: unit test với AUTH data (40 tháng)

### T009 — Forecast endpoints
- [x] T009 — `GET /marketing/forecast/{app_id}` + `GET /marketing/forecast/portfolio/summary` ✅ Implemented
  - App forecast: tất cả 4 scenarios trong 1 response
  - Portfolio: aggregate forecast qua tất cả apps có >= 12 tháng data
  - Verify: `pytest tests/marketing/test_forecast.py`

### T010 — Audit events
- [x] T010 — Thêm marketing audit events vào `apps/api/app/audit/hooks.py` ✅
  - 4 events: marketing_app_created, marketing_bulk_import, marketing_campaign_created, marketing_campaign_status_changed
  - Wired into routes.py at all 4 mutating call sites

### T011 — Router registration
- [x] T011 — Register marketing router trong `apps/api/app/main.py` ✅ Done
  - `include_router(marketing_router, prefix="/marketing")`
  - Verify: `GET /marketing/apps` trả 200 sau khi DB running

---

## Phase 3: Frontend

### T012 — Page scaffold
- [x] T012 — `apps/web/src/pages/marketing/MarketingPage.tsx` ✅
  - 4 tabs: Tổng Quan / Hiệu Suất App / Chiến Dịch / Dự Báo

### T013 — Shared components
- [x] T013 — `apps/web/src/pages/marketing/components/` ✅
  - `KpiStatusBadge.tsx`, `AppSelector.tsx`, `PlanActualChart.tsx`

### T014 — Tab 1: Portfolio Overview
- [x] T014 — `apps/web/src/pages/marketing/PortfolioTab.tsx` ✅
  - 6 KPI cards + BCG ScatterChart + Top 10 horizontal bar + Revenue Mix stacked area

### T015 — Tab 2: App Performance
- [x] T015 — `apps/web/src/pages/marketing/AppPerformanceTab.tsx` ✅
  - AppSelector + 3 trend cards + plan vs actual chart + spend chart + monthly table

### T016 — Tab 3: Campaign Evaluation
- [x] T016 — `apps/web/src/pages/marketing/CampaignTab.tsx` ✅
  - Status filter chips + inline status change + table + add form

### T017 — Tab 4: Forecast & Scenarios
- [x] T017 — `apps/web/src/pages/marketing/ForecastTab.tsx` ✅
  - AppSelector + periods selector + forecast chart (CI band + 4 scenario lines) + detail table

### T018 — Navigation + RBAC
- [x] T018 — Marketing thêm vào sidebar `AppShell.tsx` ✅
  - Route /marketing/* + AppShell routing + PieChart icon

---

## Phase 4: Polish + OpenAPI

### T019 — OpenAPI spec update
- [x] T019 — `packages/contracts/openapi/product-foundation.yaml` ✅
  - 13 marketing endpoints documented (apps, performance, campaigns, analytics, forecast)
  - 10 component schemas: AppPortfolioCreate/Update/Out, PerformanceUpsert/Out, CampaignCreate/Update/Out, BcgPoint, PortfolioOverviewOut, AppAnalyticsOut, ForecastPoint, AppForecastResponse

### T020 — End-to-end verification
- [x] T020 — Full e2e verified ✅
  - alembic 0019 head confirmed; downgrade/upgrade round-trip clean
  - Import: 48 apps, 2304 perf records, 4752 scenario lines (MATECH tenant)
  - `GET /health` → 200; `GET /marketing/apps` unauthenticated → 401 (auth guard works)
  - Portfolio overview: revenue=3,036,753, top5=[AUTH,TCSM,URT,CPK,SPK]
  - AUTH: 48 months history, 7-month ETS forecast, aggressive/base ratio=1.25 ✓
  - BCG: AUTH→cash_cow, CPK→question_mark ✓
  - KPI thresholds: exceeded(≥110%)/on_track(≥95%)/warning(≥80%)/behind(<80%) ✓
  - TypeScript build: 0 errors, 2501 modules
  - Bug fixed: service.py `get_app_analytics` was converting kpi_status string to float

---

## Dependency Order

```
T001 (migration) → T002 (models) → T003 (import CLI)
                                  → T004 (apps CRUD)     → T011 (router) ✅
                                  → T005 (performance)
                                  → T006 (campaigns)
T004+T005+T006 → T007 (analytics) → T008 (forecast) → T009
T009 → T010 → T011 ✅
T011 → T012 (page scaffold) → T013 (shared components)
T013 → T014, T015, T016, T017 (tabs, parallel)
T014–T017 → T018 (nav+RBAC) → T019 (openapi) → T020 (e2e)
```

## Summary: Phase 1 & 2 backend status

**Done (code written + syntax verified):**
- T001: Migration 0019 ✅
- T002: Models ✅
- T003: Import CLI ✅
- T004: App CRUD ✅
- T005: Performance endpoints ✅
- T006: Campaigns CRUD ✅
- T007: Analytics service ✅
- T008: Forecast service (ETS) ✅
- T009: Forecast endpoints ✅
- T011: Router registered ✅

**Pending verification (need DB running):**
- T001: `alembic upgrade head`
- T003: `python tools/import_marketing_excel.py Marketting.xlsx --dry-run`
- T010: Audit events

**Next: Phase 3 Frontend**
