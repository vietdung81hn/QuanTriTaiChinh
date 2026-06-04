import { apiFetch } from "../../lib/api";
import type { ForecastPlanOut, ListItemInfo } from "../../types/forecast";

function toQuery(params: Record<string, string | number | undefined | null>): string {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? "?" + parts.join("&") : "";
}

export function fetchListItems(startYear: number, tenantId?: string) {
  return apiFetch<ListItemInfo[]>(`/forecast/list-items${toQuery({ start_year: startYear, tenant_id: tenantId })}`);
}

export function fetchForecastPlan(
  startYear: number,
  startMonth: number,
  endYear: number,
  endMonth: number,
  tenantId?: string,
) {
  return apiFetch<ForecastPlanOut>(
    `/forecast/plan${toQuery({ start_year: startYear, start_month: startMonth, end_year: endYear, end_month: endMonth, tenant_id: tenantId })}`,
  );
}

export type SavePlanPayload = {
  start_year: number;
  start_month: number;
  end_year: number;
  end_month: number;
  rows: Array<
    | {
        id?: string;
        row_type: "data";
        sort_order: number;
        list_item_id: string;
        list_item_name: string;
        amounts: Record<number, number>; // period_key (YYYYMM) → cached amount
        formulas: Record<number, string>; // period_key → Excel formula "=…"
      }
    | {
        id?: string;
        row_type: "sum";
        sort_order: number;
        label: string;
        use_range: boolean;
        excluded_row_ids: string[];
        flow_type?: string | null;
      }
    | {
        id?: string;
        row_type: "formula";
        sort_order: number;
        label: string;
        formula: string;
        flow_type?: string | null;
      }
    | {
        id?: string;
        row_type: "custom";
        sort_order: number;
        label: string;
        amounts: Record<number, number>;
        formulas: Record<number, string>;
        actuals: Record<number, number>; // period_key → manual TT value
        actual_formulas: Record<number, string>; // period_key → Excel formula for TT cell
      }
  >;
};

export function saveForecastPlan(payload: SavePlanPayload, tenantId?: string) {
  return apiFetch<ForecastPlanOut>(
    `/forecast/plan${toQuery({ tenant_id: tenantId })}`,
    { method: "PUT", body: JSON.stringify(payload) },
  );
}

export function deleteForecastPlan(
  startYear: number,
  startMonth: number,
  endYear: number,
  endMonth: number,
  tenantId?: string,
) {
  return apiFetch<void>(
    `/forecast/plan${toQuery({ start_year: startYear, start_month: startMonth, end_year: endYear, end_month: endMonth, tenant_id: tenantId })}`,
    { method: "DELETE" },
  );
}
