import { apiFetch } from "../../lib/api";
import type {
  AccountObjectLookup,
  DebtByCustomer,
  DebtDashboard,
  DebtFilter,
  DebtItemPage,
  DebtPlan,
  DebtPlanCreateInput,
  DebtPlanFilter,
  DebtPlanListResponse,
  DebtPlanPayment,
  DebtPlanPaymentInput,
  DebtPlanSummary,
  DebtPlanUpdateInput,
  DebtScheduleEvent,
  DebtScheduleKpi,
  DebtSummary,
  DuplicateResult,
  ExpenseItemLookup,
  ImportResult,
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

// ── Debt plans (Kế hoạch công nợ) ─────────────────────────────────────────────

function planFilterParams(f: DebtPlanFilter, tenantId?: string): Record<string, string | number | undefined> {
  return {
    tenant_id: tenantId || undefined,
    plan_type: f.plan_type,
    status: f.status,
    account_object_id: f.account_object_id,
    expense_item_id: f.expense_item_id,
    issue_date_from: f.issue_date_from,
    issue_date_to: f.issue_date_to,
    due_date_from: f.due_date_from,
    due_date_to: f.due_date_to,
    q: f.q,
    page: f.page,
    page_size: f.page_size,
  };
}

export function fetchDebtPlans(f: DebtPlanFilter, tenantId?: string) {
  return apiFetch<DebtPlanListResponse>(`/debt/plans${toQuery(planFilterParams(f, tenantId))}`);
}

export function fetchDebtPlanSummary(tenantId?: string) {
  return apiFetch<DebtPlanSummary>(`/debt/plans/summary${toQuery({ tenant_id: tenantId })}`);
}

export function createDebtPlan(body: DebtPlanCreateInput, tenantId?: string) {
  return apiFetch<DebtPlan>(`/debt/plans${toQuery({ tenant_id: tenantId })}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateDebtPlan(id: string, body: DebtPlanUpdateInput, tenantId?: string) {
  return apiFetch<DebtPlan>(`/debt/plans/${id}${toQuery({ tenant_id: tenantId })}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function deleteDebtPlan(id: string, tenantId?: string) {
  return apiFetch<void>(`/debt/plans/${id}${toQuery({ tenant_id: tenantId })}`, { method: "DELETE" });
}

export function duplicateDebtPlans(ids: string[], tenantId?: string) {
  return apiFetch<DuplicateResult>(`/debt/plans/duplicate${toQuery({ tenant_id: tenantId })}`, {
    method: "POST",
    body: JSON.stringify({ ids }),
  });
}

export function addDebtPlanPayment(planId: string, body: DebtPlanPaymentInput, tenantId?: string) {
  return apiFetch<DebtPlanPayment>(`/debt/plans/${planId}/payments${toQuery({ tenant_id: tenantId })}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function deleteDebtPlanPayment(paymentId: string, tenantId?: string) {
  return apiFetch<void>(`/debt/plans/payments/${paymentId}${toQuery({ tenant_id: tenantId })}`, {
    method: "DELETE",
  });
}

export function uploadDebtPlanAttachment(planId: string, file: File, tenantId?: string) {
  const fd = new FormData();
  fd.append("file", file);
  return apiFetch<{ id: string; filename: string; mime_type: string | null; size_bytes: number | null; uploaded_at: string }>(
    `/debt/plans/${planId}/attachments${toQuery({ tenant_id: tenantId })}`,
    { method: "POST", body: fd },
  );
}

export function deleteDebtPlanAttachment(attachmentId: string, tenantId?: string) {
  return apiFetch<void>(`/debt/plans/attachments/${attachmentId}${toQuery({ tenant_id: tenantId })}`, {
    method: "DELETE",
  });
}

export function downloadDebtPlanAttachmentUrl(attachmentId: string, tenantId?: string): string {
  const qs = toQuery({ tenant_id: tenantId });
  return `/api/debt/plans/attachments/${attachmentId}/download${qs}`;
}

export function importDebtPlans(file: File, tenantId?: string) {
  const fd = new FormData();
  fd.append("file", file);
  return apiFetch<ImportResult>(`/debt/plans/import-excel${toQuery({ tenant_id: tenantId })}`, {
    method: "POST",
    body: fd,
  });
}

export function fetchAccountObjects(
  role: "all" | "customer" | "supplier" | "employee",
  q?: string,
  tenantId?: string,
) {
  return apiFetch<AccountObjectLookup[]>(
    `/debt/plans/lookups/account-objects${toQuery({ role, q, tenant_id: tenantId })}`,
  );
}

export function fetchExpenseItems(q?: string, tenantId?: string) {
  return apiFetch<ExpenseItemLookup[]>(
    `/debt/plans/lookups/expense-items${toQuery({ q, tenant_id: tenantId })}`,
  );
}
