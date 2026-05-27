# Tasks: Financial Analysis

Tasks below are generated from spec.md + plan.md. Mark `[x]` only when code is verified.
**Do not start implementation until spec is approved.**

---

## Phase 1 — Database Migrations

- [ ] T001: Migration 0006 — `financial_plans` table + RLS policy
- [ ] T002: Migration 0006 — `financial_plan_sections` table (seeded per plan)
- [ ] T003: Migration 0006 — `financial_plan_lines` table + RLS via plan_id
- [ ] T004: Migration 0006 — `financial_account_mappings` table + RLS
- [ ] T005: (conditional) Migration 0007 — `financial_scenarios` table + RLS
- [ ] T006: Verify `qtct_app` role has NOSUPERUSER NOBYPASSRLS on new tables
- [ ] T007: Alembic upgrade head — run migration, check policies with `psql`

---

## Phase 2 — Backend: Models & Schemas

- [ ] T010: SQLAlchemy model `FinancialPlan`
- [ ] T011: SQLAlchemy model `FinancialPlanSection`
- [ ] T012: SQLAlchemy model `FinancialPlanLine` (with m01–m12 columns)
- [ ] T013: SQLAlchemy model `FinancialAccountMapping`
- [ ] T014: Pydantic schema `PLPlanRead`, `PLPlanCreate`, `PLLineRead`, `PLLineCreate`, `PLLinePatch`
- [ ] T015: Pydantic schema `PLResponse` (full computed P&L response)
- [ ] T016: Pydantic schema `DashboardResponse`
- [ ] T017: Pydantic schema `BreakEvenResult`
- [ ] T018: Pydantic schema `ScenarioInput` + `ScenarioResult`

---

## Phase 3 — Backend: Dataset Handlers

- [ ] T020: `app/datasets/financial/pl_plan.py` — resolve plan lines (pct_revenue → VND)
- [ ] T021: `app/datasets/financial/pl_actual.py` — read SQL Server via account mappings
- [ ] T022: `app/datasets/financial/pl_merged.py` — merge plan + actual → PLResponse
- [ ] T023: `app/datasets/financial/dashboard.py` — aggregate KPIs + chart data
- [ ] T024: `app/datasets/financial/breakeven.py` — BEP, MOS, FC/VC breakdown, sensitivity
- [ ] T025: `app/datasets/financial/scenario.py` — stateless scenario computation
- [ ] T026: Tests cho breakeven.py: BEP formula, MOS, sensitivity scenarios
- [ ] T027: Tests cho scenario.py: slider adjustments → recomputed metrics

---

## Phase 4 — Backend: API Endpoints

- [ ] T030: `GET /api/financial/plans?year=` — get or create plan for year
- [ ] T031: `PUT /api/financial/plans/{id}` — update tax_rate
- [ ] T032: `DELETE /api/financial/plans/{id}` — delete plan (CSRF required)
- [ ] T033: `GET /api/financial/plans/{id}/lines` — list all lines
- [ ] T034: `POST /api/financial/plans/{id}/lines` — add new line
- [ ] T035: `PATCH /api/financial/plans/{id}/lines/{line_id}` — update line
- [ ] T036: `DELETE /api/financial/plans/{id}/lines/{line_id}` — delete line (CSRF)
- [ ] T037: `PUT /api/financial/plans/{id}/lines/batch` — save all (nút Lưu)
- [ ] T038: `GET /api/financial/pl?plan_id=` — full P&L 12 months
- [ ] T039: `POST /api/financial/pl/refresh?plan_id=` — refresh SQL Server data (CSRF)
- [ ] T040: `GET /api/financial/dashboard?plan_id=&months=` — dashboard KPIs + charts
- [ ] T041: `GET /api/financial/breakeven?plan_id=` — BEP analysis
- [ ] T042: `POST /api/financial/scenario/compute` — stateless scenario (CSRF)
- [ ] T043: `GET /api/financial/account-mappings` — list mappings
- [ ] T044: `POST /api/financial/account-mappings` — add mapping (CSRF)
- [ ] T045: `DELETE /api/financial/account-mappings/{id}` — delete mapping (CSRF)
- [ ] T046: RBAC permission `financial_analysis:view` + `financial_analysis:edit` seeded
- [ ] T047: API tests cho T030–T045 (mock SQL Server trong tests)

---

## Phase 5 — Frontend: Tab Dự báo P&L

- [ ] T050: Route `/financial-analysis` + tab navigation component
- [ ] T051: `YearSelector` + `TaxRateInput` + `ActionButtons` (Xóa · Làm Mới · Lưu)
- [ ] T052: `usePLPlan` hook — fetch, local state, dirty tracking
- [ ] T053: `PLTable` — sticky first column, horizontal scroll 12 months
- [ ] T054: `SectionRow` — header với nút `+` thêm dòng mới
- [ ] T055: `DetailRow` — inline edit cells (click → input[number])
- [ ] T056: `DetailRow` — badges BD/CD/%DT/Số render đúng
- [ ] T057: `DetailRow` — hover hiện icon ✏️ (sửa tên) và ✕ (xóa dòng)
- [ ] T058: `SubtotalRow` — sum of section detail rows (plan + actual TD)
- [ ] T059: `ComputedRow` — = LN GỘP, EBIT, EBT, LN RÒNG (không edit)
- [ ] T060: `RatioRow` — KH% và TD% per tháng
- [ ] T061: Delta sub-row: ± actual vs plan, format B/M/K, màu xanh/đỏ
- [ ] T062: Nút **Lưu** — batch PUT, disable khi không dirty
- [ ] T063: Nút **Xóa** — confirmation dialog trước khi DELETE
- [ ] T064: Nút **Làm Mới** — POST refresh → invalidate + refetch actual

---

## Phase 6 — Frontend: Tab Dashboard P&L

- [ ] T070: `MonthToggleBar` — T1–T12 multi-select buttons
- [ ] T071: `useDashboard` hook — fetch với selectedMonths param
- [ ] T072: 6 `KPICard` components — plan + actual + % với màu sắc
- [ ] T073: Chart 1 — `RevenueVsProfitChart` (Bar+Line combo, Recharts ComposedChart)
- [ ] T074: Chart 2 — `MarginTrendsChart` (multi-line, 0–100% Y axis)
- [ ] T075: Chart 3 — `RevenueCompositionChart` (100% horizontal stacked bar)
- [ ] T076: Chart 4 — `OPEXBreakdownChart` (donut, Recharts PieChart innerRadius)
- [ ] T077: KPI card màu đỏ khi OPEX actual > plan

---

## Phase 7 — Frontend: Tab Điểm Hòa Vốn

- [ ] T080: `useBreakEven` hook — fetch BEP result
- [ ] T081: 3 `BEPSummaryCard` (BEP Revenue, FC Total, VC Total)
- [ ] T082: `BEPStatusBanner` — xanh/đỏ, actual vs BEP threshold, ±delta
- [ ] T083: `MOSCard` — % biên an toàn + signal label
- [ ] T084: Section I — `CumulativeTable` (T1–T12) + `CumulativeChart` (bar+line)
- [ ] T085: Section II — `FCBreakdownDonut` + `FCBreakdownTable`
- [ ] T086: Section III — `VCBreakdownDonut` + `VCBreakdownTable`
- [ ] T087: Section IV — `SensitivityTable` (clickable rows) + `LinearIntersectChart`
- [ ] T088: Click sensitivity row → update selected scenario → chart re-render

---

## Phase 8 — Frontend: Tab Giả định Tài chính

- [ ] T090: `useScenario` hook — local adjustments state + debounced POST compute
- [ ] T091: `ScenarioBaseToggle` — Kế hoạch / Thực đạt / Khôi phục
- [ ] T092: 8 `ScenarioKPICard` — scenario value + base + ±%
- [ ] T093: Chart 1 — `ProfitabilityGroupedBar` (Base vs Scenario)
- [ ] T094: Chart 2 — `CostBEPGroupedBar` (dual Y axis: VND + tháng)
- [ ] T095: `SliderPanel` — 5 `ScenarioSlider` components
- [ ] T096: `ScenarioSlider` — range input (−50 to +50, step 1), label, %, computed value
- [ ] T097: Debounce 300ms slider onChange → trigger recompute
- [ ] T098: Nút "Khôi phục" — reset tất cả sliders về 0

---

## Phase 9 — Integration & Testing

- [ ] T100: End-to-end: nhập plan, lưu, reload → data persist đúng
- [ ] T101: End-to-end: account mapping → SQL Server fetch → actual hiển thị đúng
- [ ] T102: End-to-end: BEP tính đúng theo công thức (test với data sample)
- [ ] T103: End-to-end: scenario slider thay đổi → KPI + chart cập nhật đúng
- [ ] T104: Multi-tenant: tenant A không thấy plan của tenant B
- [ ] T105: CSRF: mutating endpoints từ chối thiếu CSRF token
- [ ] T106: RBAC: user không có `financial_analysis:view` → 403
