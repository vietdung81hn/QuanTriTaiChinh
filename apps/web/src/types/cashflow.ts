export type CashflowFilter = {
  q?: string;
  type?: "all" | "inflow" | "outflow";
  category_id?: number;
  fund_id?: string;
  year?: number;
  month?: number;
  date_from?: string;
  date_to?: string;
  group?: string;
  created_by?: string;
  page?: number;
  page_size?: number;
};

export type CashflowTransaction = {
  ref_date: string;
  created_by: string | null;
  flow_type: "inflow" | "outflow";
  source: "cash" | "bank";
  group_name: string | null;
  category_name: string | null;
  fund_name: string | null;
  customer_name: string | null;
  supplier_name: string | null;
  contract_code: string | null;
  invoice_no: string | null;
  amount: string;
  description: string | null;
  note: string | null;
};

export type CashflowTransactionPage = {
  items: CashflowTransaction[];
  total: number;
  page: number;
  page_size: number;
};

export type CashflowSummary = {
  total_inflow: string;
  total_outflow: string;
  net_cashflow: string;
};

export type CashflowByDayPoint = {
  date: string;
  inflow: string;
  outflow: string;
};

export type CashflowByMonthPoint = {
  year: number;
  month: number;
  inflow: string;
  outflow: string;
  net_cashflow: string;
};

export type CashflowStructureSlice = {
  category_name: string;
  amount: string;
  ratio: number;
};

export type CashflowTopCounterparty = {
  account_object_id: string;
  account_object_name: string;
  total_amount: string;
  ratio: number;
};

export type CashflowCategoryPivotRow = {
  flow_type: "inflow" | "outflow";
  category_name: string;
  monthly: Record<number, string>;
  grand_total: string;
};

export type CashflowCategoryPivot = {
  year: number;
  rows: CashflowCategoryPivotRow[];
  net_by_month: Record<number, string>;
  grand_net: string;
};

export type CashflowCategory = {
  category_id: number;
  category_name: string;
  flow_hint: "inflow" | "outflow" | "both" | null;
};

export type CashflowFund = {
  fund_id: string;
  fund_name: string;
};

export type FundBalance = {
  fund_name: string;
  bank_account_id: string | null;
  balance: string;
  ratio: number;
  fund_type: "cash" | "bank" | "savings";
};

export type FundBalanceSummary = {
  as_of_date: string;
  total_balance: string;
  funds: FundBalance[];
};

export type FundHistoryPoint = {
  date: string;
  inflow: string;
  outflow: string;
};
