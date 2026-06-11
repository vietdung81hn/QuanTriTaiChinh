import { apiFetch } from "../../lib/api";
import type {
  AccountConfigItem,
  AccountInfo,
  BreakEvenOut,
  CorrespondingAccountInfo,
  CostType,
  DashboardOut,
  ExpenseItemInfo,
  FinancialPlanOut,
  FinancialPlanRangeOut,
  FlowType,
  RowFormat,
} from "../../types/financial";

function toQuery(params: Record<string, string | number | undefined | null>): string {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? "?" + parts.join("&") : "";
}

export function fetchPlans(tenantId?: string) {
  return apiFetch<FinancialPlanOut[]>(`/financial/plans${toQuery({ tenant_id: tenantId })}`);
}

type RowPayload =
  | { id?: string; row_type: "header"; sort_order: number; name: string; row_format?: RowFormat; flow_type?: FlowType | null }
  | { id?: string; row_type: "data"; sort_order: number; name: string; account_config: AccountConfigItem[]; plan: Record<number, number>; plan_formulas: Record<number, string>; row_format?: RowFormat; flow_type?: FlowType | null; cost_type?: CostType | null }
  | { id?: string; row_type: "formula"; sort_order: number; name: string; formula: string; row_format?: RowFormat; flow_type?: FlowType | null };

// ── Plan range (khoảng tháng→tháng, vắt qua nhiều năm) — keyed period_key=YYYYMM ──

export type SavePlanRangePayload = {
  from_year: number;
  from_month: number;
  to_year: number;
  to_month: number;
  tax_rate: number;
  rows: RowPayload[];
};

export function fetchPlanRange(
  fromYear: number,
  fromMonth: number,
  toYear: number,
  toMonth: number,
  tenantId?: string,
) {
  return apiFetch<FinancialPlanRangeOut>(
    `/financial/plan-range${toQuery({
      from_year: fromYear,
      from_month: fromMonth,
      to_year: toYear,
      to_month: toMonth,
      tenant_id: tenantId,
    })}`,
  );
}

export function savePlanRange(payload: SavePlanRangePayload, tenantId?: string) {
  return apiFetch<FinancialPlanRangeOut>(
    `/financial/plan-range${toQuery({ tenant_id: tenantId })}`,
    { method: "PUT", body: JSON.stringify(payload) },
  );
}

export function deletePlan(planId: string, tenantId?: string) {
  return apiFetch<void>(
    `/financial/plans/${planId}${toQuery({ tenant_id: tenantId })}`,
    { method: "DELETE" },
  );
}

export function searchAccounts(q: string, tenantId?: string) {
  return apiFetch<AccountInfo[]>(`/financial/accounts/search${toQuery({ q, tenant_id: tenantId })}`);
}

export function fetchCorrespondingAccounts(code: string, year: number, includeChildren: boolean, tenantId?: string) {
  return apiFetch<CorrespondingAccountInfo[]>(
    `/financial/accounts/corresponding${toQuery({ code, year, include_children: includeChildren ? "true" : "false", tenant_id: tenantId })}`,
  );
}

export function fetchExpenseItemTree(tenantId?: string) {
  return apiFetch<ExpenseItemInfo[]>(`/financial/expense-items/tree${toQuery({ tenant_id: tenantId })}`);
}

export function fetchDashboard(
  fromYear: number,
  fromMonth: number,
  toYear: number,
  toMonth: number,
  tenantId?: string,
) {
  return apiFetch<DashboardOut>(
    `/financial/dashboard${toQuery({
      from_year: fromYear,
      from_month: fromMonth,
      to_year: toYear,
      to_month: toMonth,
      tenant_id: tenantId,
    })}`,
  );
}

export function fetchBreakEven(planId: string, tenantId?: string) {
  return apiFetch<BreakEvenOut>(`/financial/breakeven${toQuery({ plan_id: planId, tenant_id: tenantId })}`);
}
