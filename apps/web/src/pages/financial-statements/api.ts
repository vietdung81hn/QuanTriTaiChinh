import { apiFetch } from "../../lib/api";
import type {
  FinancialStatementCatalog,
  FinancialStatementCode,
  FinancialStatementFilters,
  FinancialStatementReport,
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

