import { apiFetch } from "../../lib/api";
import type {
  CondensedBsLine,
  CondensedBsPeriodResult,
  FinancialStatementCatalog,
  FinancialStatementCode,
  FinancialStatementFilters,
  FinancialStatementReport,
  RatioDef,
  RatioInputsResult,
  RatioPeriodResult,
} from "../../types/financialStatements";

function toQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const parts = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  return parts.length ? `?${parts.join("&")}` : "";
}

export function fetchFinancialStatementCatalog(tenantId?: string) {
  return apiFetch<FinancialStatementCatalog>(
    `/financial-statements/catalog${toQuery({ tenant_id: tenantId })}`,
  );
}

export function fetchFinancialStatementReport(
  reportCode: FinancialStatementCode,
  filters: FinancialStatementFilters,
  tenantId?: string,
) {
  return apiFetch<FinancialStatementReport>(
    `/financial-statements/${encodeURIComponent(reportCode)}${toQuery({
      tenant_id: tenantId,
      year: filters.year,
      from_date: filters.from_date,
      to_date: filters.to_date,
      include_dependent_branch: filters.include_dependent_branch,
      is_similar_branch: filters.is_similar_branch,
      is_working_with_management_book: filters.is_working_with_management_book,
      is_balance_both_side: filters.is_balance_both_side,
    })}`,
  );
}

type HiddenRowsResponse = { row_keys: string[] };

export function fetchHiddenRows(reportCode: FinancialStatementCode, tenantId?: string) {
  return apiFetch<HiddenRowsResponse>(
    `/financial-statements/${encodeURIComponent(reportCode)}/hidden-rows${toQuery({ tenant_id: tenantId })}`,
  );
}

export function saveHiddenRows(reportCode: FinancialStatementCode, rowKeys: string[], tenantId?: string) {
  return apiFetch<HiddenRowsResponse>(
    `/financial-statements/${encodeURIComponent(reportCode)}/hidden-rows${toQuery({ tenant_id: tenantId })}`,
    { method: "PUT", body: JSON.stringify({ row_keys: rowKeys }) },
  );
}

export function fetchRatioCatalog(tenantId?: string) {
  return apiFetch<{ items: RatioDef[] }>(
    `/financial-statements/ratios/catalog${toQuery({ tenant_id: tenantId })}`,
  );
}

export function fetchRatioPeriod(year: number, periodKey: string, tenantId?: string) {
  return apiFetch<RatioPeriodResult>(
    `/financial-statements/ratios/period${toQuery({ tenant_id: tenantId, year, period: periodKey })}`,
  );
}

export function fetchCondensedBsCatalog(tenantId?: string) {
  return apiFetch<{ items: CondensedBsLine[] }>(
    `/financial-statements/condensed-balance-sheet/catalog${toQuery({ tenant_id: tenantId })}`,
  );
}

export function fetchCondensedBsPeriod(year: number, periodKey: string, tenantId?: string) {
  return apiFetch<CondensedBsPeriodResult>(
    `/financial-statements/condensed-balance-sheet/period${toQuery({ tenant_id: tenantId, year, period: periodKey })}`,
  );
}

export function saveRatioInputs(
  year: number,
  periodKey: string,
  values: Record<string, number>,
  tenantId?: string,
) {
  return apiFetch<RatioInputsResult>(
    `/financial-statements/ratios/inputs${toQuery({ tenant_id: tenantId })}`,
    { method: "PUT", body: JSON.stringify({ year, period_key: periodKey, values }) },
  );
}

