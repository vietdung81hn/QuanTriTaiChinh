import { apiFetch } from "../../lib/api";
import type {
  CashflowByDayPoint,
  CashflowByMonthPoint,
  CashflowCategory,
  CashflowCategoryPivot,
  CashflowFilter,
  CashflowFund,
  CashflowStructureSlice,
  CashflowSummary,
  CashflowTopCounterparty,
  CashflowTransactionPage,
  FundBalanceSummary,
  FundHistoryPoint,
} from "../../types/cashflow";

function toQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? "?" + parts.join("&") : "";
}

function filterParams(f: CashflowFilter, tenantId?: string): Record<string, string | number | undefined> {
  return {
    tenant_id: tenantId || undefined,
    q: f.q ?? undefined,
    type: f.type ?? undefined,
    category_id: f.category_id ?? undefined,
    fund_id: f.fund_id ?? undefined,
    year: f.year ?? undefined,
    month: f.month ?? undefined,
    date_from: f.date_from ?? undefined,
    date_to: f.date_to ?? undefined,
    group: f.group ?? undefined,
    created_by: f.created_by ?? undefined,
    page: f.page ?? undefined,
    page_size: f.page_size ?? undefined,
  };
}

export function fetchCashflowSummary(f: CashflowFilter, tenantId?: string) {
  return apiFetch<CashflowSummary>(`/cashflow/summary${toQuery(filterParams(f, tenantId))}`);
}

export function fetchCashflowTransactions(f: CashflowFilter, tenantId?: string) {
  return apiFetch<CashflowTransactionPage>(`/cashflow/transactions${toQuery(filterParams(f, tenantId))}`);
}

export function fetchCashflowByDay(f: CashflowFilter, tenantId?: string) {
  return apiFetch<CashflowByDayPoint[]>(`/cashflow/by-day${toQuery(filterParams(f, tenantId))}`);
}

export function fetchCashflowByMonth(f: CashflowFilter, tenantId?: string) {
  return apiFetch<CashflowByMonthPoint[]>(`/cashflow/by-month${toQuery(filterParams(f, tenantId))}`);
}

export function fetchInflowStructure(f: CashflowFilter, tenantId?: string) {
  return apiFetch<CashflowStructureSlice[]>(`/cashflow/inflow-structure${toQuery(filterParams(f, tenantId))}`);
}

export function fetchOutflowStructure(f: CashflowFilter, tenantId?: string) {
  return apiFetch<CashflowStructureSlice[]>(`/cashflow/outflow-structure${toQuery(filterParams(f, tenantId))}`);
}

export function fetchTopCustomers(f: CashflowFilter, tenantId?: string) {
  return apiFetch<CashflowTopCounterparty[]>(`/cashflow/top-customers${toQuery(filterParams(f, tenantId))}`);
}

export function fetchTopSuppliers(f: CashflowFilter, tenantId?: string) {
  return apiFetch<CashflowTopCounterparty[]>(`/cashflow/top-suppliers${toQuery(filterParams(f, tenantId))}`);
}

export function fetchCategoryPivot(f: CashflowFilter, tenantId?: string) {
  return apiFetch<CashflowCategoryPivot>(`/cashflow/category-pivot${toQuery(filterParams(f, tenantId))}`);
}

export function fetchCategories(tenantId?: string) {
  return apiFetch<CashflowCategory[]>(`/cashflow/categories${toQuery({ tenant_id: tenantId })}`);
}

export function fetchCashflowFunds(tenantId?: string) {
  return apiFetch<CashflowFund[]>(`/cashflow/funds${toQuery({ tenant_id: tenantId })}`);
}

export function fetchFundBalances(asOfDate?: string, tenantId?: string) {
  return apiFetch<FundBalanceSummary>(`/funds/balances${toQuery({ as_of_date: asOfDate, tenant_id: tenantId })}`);
}

export function fetchFundHistory(bankAccountId: string, year: number, month?: number, tenantId?: string) {
  return apiFetch<FundHistoryPoint[]>(`/funds/history${toQuery({ bank_account_id: bankAccountId, year, month, tenant_id: tenantId })}`);
}
