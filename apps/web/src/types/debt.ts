export type DebtFilter = {
  q?: string;
  debt_type?: "all" | "receivable" | "payable";
  status?: "all" | "outstanding" | "paid";
  account_object_id?: string;
  year?: number;
  month?: number;
  date_from?: string;
  date_to?: string;
  page?: number;
  page_size?: number;
};

export type DebtSummary = {
  total_receivable: string;
  total_payable: string;
  net_debt: string;
};

export type DebtItem = {
  ref_date: string;
  created_by: string | null;
  debt_type: "receivable" | "payable";
  status: "outstanding" | "paid" | "overdue";
  contract_code: string | null;
  ref_no: string | null;
  account_object_name: string | null;
  amount: string;
  after_adjustment: null;
  paid_amount: string;
  remaining: string;
  due_date: string | null;
  description: string | null;
  note: string | null;
  collection_month: string | null;
  manual_paid: string | null;
  row_key: string;
};

export type DebtItemPage = {
  items: DebtItem[];
  total: number;
  page: number;
  page_size: number;
};

export type DebtDashboard = {
  period_year: number;
  opening_receivable: string;
  incurred_receivable: string;
  collected: string;
  closing_receivable: string;
  opening_payable: string;
  incurred_payable: string;
  paid: string;
  closing_payable: string;
  net_debt_closing: string;
};

export type DebtByCustomer = {
  account_object_id: string;
  account_object_name: string;
  opening_balance: string;
  opening_balance_oc: string;
  incurred: string;
  incurred_oc: string;
  collected: string;
  collected_oc: string;
  closing_balance: string;
  thang_tt?: string | null;
  so_tien_tt?: string | null;
};

export type DebtScheduleKpi = {
  expected_inflow: string;
  expected_outflow: string;
  net_expected: string;
  overdue_count: number;
};

export type DebtScheduleEvent = {
  due_date: string;
  account_object_name: string | null;
  amount: string;
  debt_type: "receivable" | "payable";
  ref_no: string | null;
  description: string | null;
  is_overdue: boolean;
};

// ── Debt plans (Kế hoạch công nợ) ─────────────────────────────────────────────

export type DebtPlanType = "receivable" | "payable";
export type DebtPlanStatus = "unpaid" | "partial" | "paid" | "overdue";

export type DebtPlanPayment = {
  id: string;
  payment_date: string;
  amount: string;
  method: string | null;
  account: string | null;
  note: string | null;
  created_at: string;
};

export type DebtPlanAttachment = {
  id: string;
  filename: string;
  mime_type: string | null;
  size_bytes: number | null;
  uploaded_at: string;
};

export type DebtPlan = {
  id: string;
  plan_type: DebtPlanType;
  account_object_id: string;
  account_object_code: string | null;
  account_object_name: string | null;
  expense_item_id: string | null;
  expense_item_code: string | null;
  expense_item_name: string | null;
  description: string;
  ref_code: string | null;
  currency: string;
  amount_original: string;
  exchange_rate: string;
  amount_vnd: string;
  issue_date: string;
  due_date: string;
  actual_payment_date: string | null;
  reminder_days_before: number;
  payment_status: DebtPlanStatus;
  paid_amount: string;
  remaining: string;
  note: string | null;
  assignee_account_object_id: string | null;
  assignee_account_object_name: string | null;
  payments: DebtPlanPayment[];
  attachments: DebtPlanAttachment[];
  created_at: string;
  updated_at: string;
};

export type DebtPlanFilter = {
  plan_type: "all" | DebtPlanType;
  status: "all" | DebtPlanStatus;
  account_object_id?: string;
  expense_item_id?: string;
  issue_date_from?: string;
  issue_date_to?: string;
  due_date_from?: string;
  due_date_to?: string;
  q?: string;
  page: number;
  page_size: number;
};

export type DebtPlanListResponse = {
  items: DebtPlan[];
  total: number;
  page: number;
  page_size: number;
};

export type DebtPlanSummary = {
  total_receivable: string;
  total_payable: string;
  total_paid: string;
  total_remaining: string;
  total_overdue: string;
};

export type AccountObjectLookup = { id: string; code: string | null; name: string | null };
export type ExpenseItemLookup = { id: string; code: string | null; name: string | null };

export type DebtPlanCreateInput = {
  plan_type: DebtPlanType;
  account_object_id: string;
  account_object_code?: string | null;
  account_object_name?: string | null;
  expense_item_id?: string | null;
  expense_item_code?: string | null;
  expense_item_name?: string | null;
  description: string;
  ref_code?: string | null;
  currency: string;
  amount_original: string;
  exchange_rate: string;
  issue_date: string;
  due_date: string;
  actual_payment_date?: string | null;
  reminder_days_before: number;
  note?: string | null;
  assignee_account_object_id?: string | null;
  assignee_account_object_name?: string | null;
};

export type DebtPlanUpdateInput = Partial<DebtPlanCreateInput>;

export type DebtPlanPaymentInput = {
  payment_date: string;
  amount: string;
  method?: string | null;
  account?: string | null;
  note?: string | null;
};

export type DuplicateResult = { created: number; ids: string[] };
export type ImportResult = { created: number; errors: { row: number; message: string }[] };
