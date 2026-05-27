import { apiFetch } from "../../lib/api";
import type {
  DebtByCustomer,
  DebtDashboard,
  DebtFilter,
  DebtItemPage,
  DebtScheduleEvent,
  DebtScheduleKpi,
  DebtSummary,
} from "../../types/debt";

function toQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? "?" + parts.join("&") : "";
}

function filterParams(f: DebtFilter, tenantId?: string): Record<string, string | number | undefined> {
  return {
    tenant_id: tenantId || undefined,
    q: f.q ?? undefined,
    debt_type: f.debt_type ?? undefined,
    status: f.status ?? undefined,
    account_object_id: f.account_object_id ?? undefined,
    year: f.year ?? undefined,
    month: f.month ?? undefined,
    date_from: f.date_from ?? undefined,
    date_to: f.date_to ?? undefined,
    page: f.page ?? undefined,
    page_size: f.page_size ?? undefined,
  };
}

export function fetchDebtSummary(f: DebtFilter, tenantId?: string) {
  return apiFetch<DebtSummary>(`/debt/summary${toQuery(filterParams(f, tenantId))}`);
}

export function fetchDebtItems(f: DebtFilter, tenantId?: string) {
  return apiFetch<DebtItemPage>(`/debt/items${toQuery(filterParams(f, tenantId))}`);
}

export function fetchDebtDashboard(year: number, month?: number, dateFrom?: string, dateTo?: string, tenantId?: string) {
  return apiFetch<DebtDashboard>(`/debt/dashboard${toQuery({ year, month, date_from: dateFrom, date_to: dateTo, tenant_id: tenantId })}`);
}

export function fetchDebtByCustomer(year: number, month?: number, dateFrom?: string, dateTo?: string, tenantId?: string) {
  return apiFetch<DebtByCustomer[]>(`/debt/by-customer${toQuery({ year, month, date_from: dateFrom, date_to: dateTo, tenant_id: tenantId })}`);
}

export function fetchDebtBySupplier(year: number, month?: number, dateFrom?: string, dateTo?: string, tenantId?: string) {
  return apiFetch<DebtByCustomer[]>(`/debt/by-supplier${toQuery({ year, month, date_from: dateFrom, date_to: dateTo, tenant_id: tenantId })}`);
}

export type SupplementalEntry = {
  id: string;
  report_key: string;
  scope: string;
  period: string;
  row_key: string;
  data: Record<string, string>;
  created_by: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export function fetchDebtSupplemental(reportKey: string, period?: string, tenantId?: string) {
  return apiFetch<SupplementalEntry[]>(
    `/reports/${reportKey}/supplemental${toQuery({ period, tenant_id: tenantId })}`,
  );
}

export function saveDebtSupplemental(
  reportKey: string,
  payload: { scope: string; period: string; row_key: string; data: Record<string, string> },
  tenantId?: string,
) {
  return apiFetch<SupplementalEntry>(
    `/reports/${reportKey}/supplemental${toQuery({ tenant_id: tenantId })}`,
    { method: "PUT", body: JSON.stringify(payload) },
  );
}

export function fetchDebtScheduleKpi(
  params: { year: number; month: number; debtType?: string },
  tenantId?: string,
) {
  return apiFetch<DebtScheduleKpi>(
    `/debt/schedule/kpi${toQuery({ year: params.year, month: params.month, debt_type: params.debtType || "all", tenant_id: tenantId })}`,
  );
}

export function fetchDebtScheduleEvents(
  params: { year: number; month: number; debtType?: string; view?: string; weekStart?: string },
  tenantId?: string,
) {
  return apiFetch<DebtScheduleEvent[]>(
    `/debt/schedule/events${toQuery({ year: params.year, month: params.month, debt_type: params.debtType || "all", view: params.view || "month", week_start: params.weekStart, tenant_id: tenantId })}`,
  );
}
