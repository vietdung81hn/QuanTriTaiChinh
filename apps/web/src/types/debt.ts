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
  inv_no: string | null;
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
  is_overdue: boolean;
};
