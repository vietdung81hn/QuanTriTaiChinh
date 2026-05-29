import { apiFetch } from "../../lib/api";
import type {
  AppAnalytics,
  AppForecastResponse,
  AppPortfolio,
  BaselinePlanOut,
  Campaign,
  ImportPreviewOut,
  InventoryCategory,
  InventoryItemOption,
  KpiCheckpoint,
  KpiCheckpointUpsertPayload,
  MarketingScenario,
  PerformanceRecord,
  PerformanceUpsertPayload,
  PortfolioOverview,
  PortfolioPnlRollup,
  ScenarioActivateResult,
  ScenarioComparison,
  ScenarioLine,
  ScenarioLineUpsertPayload,
  ScenarioSyncMode,
  ScenarioType,
} from "../../types/marketing";

function tid(tenantId?: string): string {
  return tenantId ? `?tenant_id=${tenantId}` : "";
}

function qs(params: Record<string, string | number | boolean | undefined>): string {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? "?" + parts.join("&") : "";
}

export function fetchApps(tenantId?: string): Promise<AppPortfolio[]> {
  return apiFetch(`/marketing/apps${tid(tenantId)}`);
}

export function fetchPerformance(year: number, month: number, tenantId?: string): Promise<PerformanceRecord[]> {
  return apiFetch(`/marketing/performance${qs({ year, month, tenant_id: tenantId })}`);
}

export function fetchAppPerformance(appId: string, tenantId?: string): Promise<PerformanceRecord[]> {
  return apiFetch(`/marketing/performance/${appId}${tid(tenantId)}`);
}

export function deletePerformanceRecord(appId: string, year: number, month: number, tenantId?: string): Promise<void> {
  return apiFetch(`/marketing/performance/${appId}/${year}/${month}${tid(tenantId)}`, { method: "DELETE" });
}

export function fetchCampaigns(appId?: string, status?: string, currency: "vnd" | "oc" = "vnd", tenantId?: string): Promise<Campaign[]> {
  return apiFetch(`/marketing/campaigns${qs({ app_id: appId, status, currency, tenant_id: tenantId })}`);
}

export function createCampaign(body: Omit<Campaign, "id" | "tenant_id" | "app_code" | "budget_utilization_pct" | "romi">, tenantId?: string): Promise<Campaign> {
  return apiFetch(`/marketing/campaigns${tid(tenantId)}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateCampaign(id: string, body: Partial<Campaign>, tenantId?: string): Promise<Campaign> {
  return apiFetch(`/marketing/campaigns/${id}${tid(tenantId)}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function fetchPortfolioOverview(year: number, month: number, currency: "vnd" | "oc" = "vnd", tenantId?: string): Promise<PortfolioOverview> {
  return apiFetch(`/marketing/analytics/portfolio${qs({ year, month, currency, tenant_id: tenantId })}`);
}

export function fetchAppAnalytics(appId: string, year: number, currency: "vnd" | "oc" = "vnd", tenantId?: string): Promise<AppAnalytics> {
  return apiFetch(`/marketing/analytics/app/${appId}${qs({ year, currency, tenant_id: tenantId })}`);
}

export function fetchPortfolioPnl(
  year: number,
  month: number,
  periods = 15,
  currency: "vnd" | "oc" = "vnd",
  tenantId?: string,
): Promise<PortfolioPnlRollup> {
  return apiFetch(`/marketing/analytics/portfolio-pnl${qs({ year, month, periods, currency, tenant_id: tenantId })}`);
}

export function fetchCheckpoints(
  appId: string,
  year?: number,
  tenantId?: string,
): Promise<KpiCheckpoint[]> {
  return apiFetch(`/marketing/checkpoints/${appId}${qs({ year, tenant_id: tenantId })}`);
}

export function upsertCheckpoint(
  body: KpiCheckpointUpsertPayload,
  tenantId?: string,
): Promise<KpiCheckpoint> {
  return apiFetch(`/marketing/checkpoints${tid(tenantId)}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function deleteCheckpoint(checkpointId: string, tenantId?: string): Promise<void> {
  return apiFetch(`/marketing/checkpoints/${checkpointId}${tid(tenantId)}`, { method: "DELETE" });
}

// ── Scenarios (named plan versions) ─────────────────────────────────────────

export function fetchScenarios(
  tenantId?: string,
  filters?: { is_baseline?: boolean; year?: number },
): Promise<MarketingScenario[]> {
  return apiFetch(`/marketing/scenarios${qs({
    is_baseline: filters?.is_baseline,
    year: filters?.year,
    tenant_id: tenantId,
  })}`);
}

// ── Baselines (snapshot of plan at a point in time) ─────────────────────────

export function createBaseline(
  body: { year: number; name: string },
  tenantId?: string,
): Promise<MarketingScenario> {
  return apiFetch(`/marketing/scenarios/baseline${tid(tenantId)}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function clearBaselineFlag(
  scenarioId: string,
  tenantId?: string,
): Promise<MarketingScenario> {
  return apiFetch(`/marketing/scenarios/${scenarioId}/baseline-flag${tid(tenantId)}`, {
    method: "DELETE",
  });
}

export function fetchBaselinePlan(
  baselineScenarioId: string,
  filters?: { app_id?: string; year?: number },
  tenantId?: string,
): Promise<BaselinePlanOut> {
  return apiFetch(`/marketing/performance/baseline${qs({
    baseline_scenario_id: baselineScenarioId,
    app_id: filters?.app_id,
    year: filters?.year,
    tenant_id: tenantId,
  })}`);
}


export function createScenario(
  body: { name: string; type: ScenarioType; period_start: string; period_end: string },
  tenantId?: string,
): Promise<MarketingScenario> {
  return apiFetch(`/marketing/scenarios${tid(tenantId)}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateScenario(
  id: string,
  body: Partial<{ name: string; type: ScenarioType; period_start: string; period_end: string }>,
  tenantId?: string,
): Promise<MarketingScenario> {
  return apiFetch(`/marketing/scenarios/${id}${tid(tenantId)}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function deleteScenario(id: string, tenantId?: string): Promise<void> {
  return apiFetch(`/marketing/scenarios/${id}${tid(tenantId)}`, { method: "DELETE" });
}

export function fetchScenarioLines(scenarioId: string, tenantId?: string): Promise<ScenarioLine[]> {
  return apiFetch(`/marketing/scenarios/${scenarioId}/lines${tid(tenantId)}`);
}

export function bulkUpsertScenarioLines(
  scenarioId: string,
  items: ScenarioLineUpsertPayload[],
  tenantId?: string,
): Promise<void> {
  return apiFetch(`/marketing/scenarios/${scenarioId}/lines/bulk${tid(tenantId)}`, {
    method: "POST",
    body: JSON.stringify(items),
  });
}

export function activateScenario(
  scenarioId: string,
  sync_mode: ScenarioSyncMode,
  tenantId?: string,
): Promise<ScenarioActivateResult> {
  return apiFetch(`/marketing/scenarios/${scenarioId}/activate${tid(tenantId)}`, {
    method: "POST",
    body: JSON.stringify({ sync_mode }),
  });
}

export function cloneScenario(
  scenarioId: string,
  body: { new_name: string; period_start?: string | null; period_end?: string | null },
  tenantId?: string,
): Promise<MarketingScenario> {
  return apiFetch(`/marketing/scenarios/${scenarioId}/clone${tid(tenantId)}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function compareScenarios(
  ids: string[],
  tenantId?: string,
): Promise<ScenarioComparison> {
  return apiFetch(`/marketing/scenarios/compare${qs({ ids: ids.join(","), tenant_id: tenantId })}`);
}

export function fetchAppForecast(appId: string, periods = 7, currency: "vnd" | "oc" = "vnd", tenantId?: string): Promise<AppForecastResponse> {
  return apiFetch(`/marketing/forecast/${appId}${qs({ periods, currency, tenant_id: tenantId })}`);
}

export function bulkUpsertPerformance(items: PerformanceUpsertPayload[], tenantId?: string): Promise<void> {
  return apiFetch(`/marketing/performance/bulk${tid(tenantId)}`, {
    method: "POST",
    body: JSON.stringify(items),
  });
}

export function importExcelPreview(file: File, tenantId?: string): Promise<ImportPreviewOut> {
  const formData = new FormData();
  formData.append("file", file);
  return apiFetch(`/marketing/performance/import${tid(tenantId)}`, {
    method: "POST",
    body: formData,
  });
}

export function fetchAccountingData(
  appId: string,
  year: number,
  currency: "vnd" | "oc" = "vnd",
  tenantId?: string,
): Promise<{ year: number; currency: string; monthly: Record<string, { revenue: string; spend: string }> }> {
  return apiFetch(`/marketing/performance/from-accounting${qs({ app_id: appId, year, currency, tenant_id: tenantId })}`);
}

export function fetchInventoryCategories(tenantId?: string): Promise<InventoryCategory[]> {
  return apiFetch(`/marketing/inventory-categories${tid(tenantId)}`);
}

export function fetchInventoryItems(categoryId: string, tenantId?: string): Promise<InventoryItemOption[]> {
  return apiFetch(`/marketing/inventory-items${qs({ category_id: categoryId, tenant_id: tenantId })}`);
}

export function createApp(
  body: {
    code: string;
    name: string;
    category: "iap_pure" | "hybrid" | "old" | "new" | "discontinued";
    monetization_model?: "iap" | "ads" | "hybrid";
    status?: string;
    launch_date?: string | null;
    notes?: string | null;
    inventory_item_code?: string | null;
  },
  tenantId?: string,
): Promise<AppPortfolio> {
  return apiFetch(`/marketing/apps${tid(tenantId)}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateApp(
  appId: string,
  body: Partial<{
    name: string;
    category: "iap_pure" | "hybrid" | "old" | "new" | "discontinued";
    monetization_model: "iap" | "ads" | "hybrid";
    status: string;
    launch_date: string | null;
    notes: string | null;
    inventory_item_code: string | null;
  }>,
  tenantId?: string,
): Promise<AppPortfolio> {
  return apiFetch(`/marketing/apps/${appId}${tid(tenantId)}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}
