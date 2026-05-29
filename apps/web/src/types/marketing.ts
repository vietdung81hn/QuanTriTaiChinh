export interface AppPortfolio {
  id: string;
  tenant_id: string;
  code: string;
  name: string;
  category: "iap_pure" | "hybrid" | "old" | "new" | "discontinued";
  monetization_model: string;
  status: string;
  launch_date: string | null;
  notes: string | null;
  inventory_item_code: string | null;
}

export interface InventoryCategory {
  id: string;
  code: string;
  name: string;
}

export interface InventoryItemOption {
  id: string;
  code: string;
  name: string;
}

export interface PerformanceRecord {
  id: string;
  app_id: string;
  year: number;
  month: number;
  revenue_actual: string;
  revenue_plan: string;
  spend_actual: string;
  spend_plan: string;
  revenue_actual_oc: string | null;
  revenue_plan_oc: string | null;
  spend_actual_oc: string | null;
  spend_plan_oc: string | null;
  kpi_target_days: number | null;
  kpi_actual_days: number | null;
  kpi_achievement_pct: string | null;
  period_mid_actual: string | null;
  apple_fee_pct: string | null;
  tax_pct: string | null;
  cost_operate: string;
  cost_operate_oc: string | null;
  notes: string | null;
  kpi_pct: string | null;
  romi: string | null;
  kpi_status: "exceeded" | "on_track" | "warning" | "behind" | "no_data" | null;
  apple_fee_amount: string | null;
  tax_amount: string | null;
  gross_profit: string | null;
  net_profit: string | null;
}

export interface Campaign {
  id: string;
  tenant_id: string;
  app_id: string;
  app_code: string | null;
  name: string;
  start_date: string;
  end_date: string | null;
  budget_plan: string;
  spend_actual: string;
  revenue_target: string;
  budget_plan_oc: string | null;
  spend_actual_oc: string | null;
  revenue_target_oc: string | null;
  objective: string | null;
  status: string;
  notes: string | null;
  budget_utilization_pct: string | null;
  romi: string | null;
}

export interface BcgPoint {
  app_id: string;
  code: string;
  name: string;
  revenue_share_pct: string;
  yoy_growth_pct: string | null;
  revenue_abs: string;
  bcg_class: "star" | "cash_cow" | "question_mark" | "dog";
}

export interface PortfolioOverview {
  year: number;
  month: number;
  total_revenue_actual: string;
  total_revenue_plan: string;
  kpi_pct: string | null;
  apps_on_track: number;
  apps_total: number;
  total_spend: string;
  portfolio_romi: string | null;
  mom_growth_pct: string | null;
  total_apple_fee: string;
  total_tax: string;
  total_cost_operate: string;
  total_gross_profit: string;
  total_net_profit: string;
  top_apps: { app_id: string; code: string; revenue: string }[];
  bcg_data: BcgPoint[];
  revenue_mix_monthly: { year: number; month: number; iap_pure: string; hybrid: string; old: string; new: string; discontinued: string }[];
}

export type ScenarioType = "safe" | "light_growth" | "aggressive" | "custom";
export type ScenarioSyncMode = "none" | "revenue_plan" | "revenue_and_spend_plan";

export interface MarketingScenario {
  id: string;
  tenant_id: string;
  name: string;
  type: ScenarioType;
  version: number;
  period_start: string;
  period_end: string;
  is_active: boolean;
  is_baseline: boolean;
  baseline_for_year: number | null;
  baseline_locked_at: string | null;
  baseline_locked_by_user_id: string | null;
}

export interface BaselinePlanRow {
  app_id: string;
  year: number;
  month: number;
  revenue_plan: string;
  spend_plan: string;
}

export interface BaselinePlanOut {
  scenario: MarketingScenario;
  rows: BaselinePlanRow[];
}

export interface ScenarioLine {
  id: string;
  scenario_id: string;
  app_id: string;
  year: number;
  month: number;
  revenue_projected: string;
  spend_projected: string;
  growth_factor: string;
}

export interface ScenarioLineUpsertPayload {
  app_id: string;
  year: number;
  month: number;
  revenue_projected: string;
  spend_projected: string;
  growth_factor?: string;
}

export interface ScenarioActivateResult {
  scenario_id: string;
  sync_mode: ScenarioSyncMode;
  applied_count: number;
  inserted_count: number;
}

export interface ScenarioComparisonCell {
  scenario_id: string;
  name: string;
  revenue_projected: string;
  spend_projected: string;
}

export interface ScenarioComparisonRow {
  year: number;
  month: number;
  cells: ScenarioComparisonCell[];
  revenue_total: string;
  spend_total: string;
}

export interface ScenarioComparison {
  scenarios: MarketingScenario[];
  rows: ScenarioComparisonRow[];
}

export interface KpiCheckpoint {
  id: string;
  app_id: string;
  year: number;
  month: number;
  cutoff_day: number;
  actual_value: string;
  actual_value_oc: string | null;
  plan_per_day: string | null;
  achievement_pct: string | null;
  note: string | null;
}

export interface KpiCheckpointUpsertPayload {
  app_id: string;
  year: number;
  month: number;
  cutoff_day: number;
  actual_value: string;
  actual_value_oc: string | null;
  plan_per_day: string | null;
  note: string | null;
}

export interface PortfolioPnlRow {
  year: number;
  month: number;
  revenue_iap: string;
  revenue_hybrid: string;
  revenue_total: string;
  cost_iap: string;
  cost_hybrid: string;
  cost_total: string;
  apple_fee: string;
  tax_amount: string;
  cost_operate: string;
  gross_profit: string;
  net_profit: string;
}

export interface PortfolioPnlRollup {
  anchor_year: number;
  anchor_month: number;
  periods: number;
  rows: PortfolioPnlRow[];
}

export interface AppAnalytics {
  app_id: string;
  code: string;
  name: string;
  year: number;
  monthly: PerformanceRecord[];
  trend_revenue_pct: string | null;
  trend_spend_pct: string | null;
  trend_romi_pct: string | null;
}

export interface PerformanceUpsertPayload {
  app_id: string;
  year: number;
  month: number;
  revenue_actual: string;
  revenue_plan: string;
  spend_actual: string;
  spend_plan: string;
  revenue_actual_oc: string | null;
  revenue_plan_oc: string | null;
  spend_actual_oc: string | null;
  spend_plan_oc: string | null;
  kpi_target_days: number | null;
  kpi_actual_days: number | null;
  apple_fee_pct: string | null;
  tax_pct: string | null;
  cost_operate: string;
  cost_operate_oc: string | null;
  notes: string | null;
}

export interface ImportPreviewOut {
  valid: PerformanceUpsertPayload[];
  errors: string[];
  total_rows: number;
}

export interface ForecastPoint {
  year: number;
  month: number;
  value: number;
  lower_80: number | null;
  upper_80: number | null;
}

export interface AppForecastResponse {
  app_id: string;
  scenario: string;
  history: ForecastPoint[];
  forecast: ForecastPoint[];
  scenarios: Record<string, ForecastPoint[]>;
}
