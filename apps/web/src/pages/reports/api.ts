import { apiFetch } from "../../lib/api";
import type {
  GridCellOut,
  GridSaveRequest,
  HandlerSpecOut,
  ReportCreate,
  ReportFull,
  ReportListItem,
  ReportRunOut,
  ReportUpdate,
} from "./reportTypes";

function toQuery(params: Record<string, string | number | undefined | null>): string {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? "?" + parts.join("&") : "";
}

export function listReports() {
  return apiFetch<ReportListItem[]>("/reports");
}

export function listHandlers() {
  return apiFetch<HandlerSpecOut[]>("/reports/handlers");
}

export function fetchReportRun(
  key: string,
  startYear: number,
  startMonth: number,
  endYear: number,
  endMonth: number,
  tenantId?: string,
) {
  return apiFetch<ReportRunOut>(
    `/reports/${encodeURIComponent(key)}/run${toQuery({
      start_year: startYear,
      start_month: startMonth,
      end_year: endYear,
      end_month: endMonth,
      tenant_id: tenantId,
    })}`,
  );
}

export function fetchGrid(
  key: string,
  startYear: number,
  startMonth: number,
  endYear: number,
  endMonth: number,
  tenantId?: string,
) {
  return apiFetch<GridCellOut[]>(
    `/reports/${encodeURIComponent(key)}/grid${toQuery({
      start_year: startYear,
      start_month: startMonth,
      end_year: endYear,
      end_month: endMonth,
      tenant_id: tenantId,
    })}`,
  );
}

export function saveGrid(key: string, payload: GridSaveRequest, tenantId?: string) {
  return apiFetch<void>(
    `/reports/${encodeURIComponent(key)}/grid${toQuery({ tenant_id: tenantId })}`,
    { method: "PUT", body: JSON.stringify(payload) },
  );
}

export function getReportDefinition(id: string) {
  return apiFetch<ReportFull>(`/reports/${encodeURIComponent(id)}`);
}

export function createReport(payload: ReportCreate) {
  return apiFetch<ReportListItem>("/reports", { method: "POST", body: JSON.stringify(payload) });
}

export function updateReport(id: string, payload: ReportUpdate) {
  return apiFetch<ReportListItem>(`/reports/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(payload) });
}

export function deleteReport(id: string) {
  return apiFetch<void>(`/reports/${encodeURIComponent(id)}`, { method: "DELETE" });
}
