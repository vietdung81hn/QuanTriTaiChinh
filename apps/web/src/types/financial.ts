export type RowFormat = {
  bold?: boolean;
  font_size?: number;
  text_align?: "left" | "center" | "right";
  bg_color?: string;
};

export type AccountConfigItem = {
  account_code: string;
  side: "debit" | "credit" | "net";
  sign: 1 | -1;
  expense_item_id?: string | null;
  expense_item_name?: string | null;
  include_children?: boolean;
  exclude_corr?: string[];
};

export type FlowType = "thu" | "chi";
export type CostType = "fixed" | "variable";

export type FinancialPlanOut = {
  id: string;
  year: number;
  tax_rate: string;
};

export type FinancialHeaderRowOut = {
  id: string;
  sort_order: number;
  name: string;
  row_type: "header";
  row_format?: RowFormat | null;
  flow_type?: FlowType | null;
};

export type FinancialDataRowOut = {
  id: string;
  sort_order: number;
  name: string;
  row_type: "data";
  account_config: AccountConfigItem[];
  plan: Record<string, string>;
  actual: Record<string, string>;
  plan_formulas?: Record<string, string>;
  row_format?: RowFormat | null;
  flow_type?: FlowType | null;
  cost_type?: CostType | null;
};

export type FinancialFormulaRowOut = {
  id: string;
  sort_order: number;
  name: string;
  row_type: "formula";
  formula: string;
  plan: Record<string, string>;
  actual: Record<string, string>;
  row_format?: RowFormat | null;
  flow_type?: FlowType | null;
};

export type FinancialRowOut = FinancialHeaderRowOut | FinancialDataRowOut | FinancialFormulaRowOut;

export type FinancialPlanWithRowsOut = {
  id: string;
  year: number;
  tax_rate: string;
  rows: FinancialRowOut[];
};

/**
 * Kế hoạch theo khoảng tháng→tháng (có thể vắt qua nhiều năm).
 * Các ô trong rows[].plan/actual/plan_formulas keyed theo period_key = year*100 + month.
 */
export type FinancialPlanRangeOut = {
  from_year: number;
  from_month: number;
  to_year: number;
  to_month: number;
  tax_rate: string;
  rows: FinancialRowOut[];
};

export type AccountInfo = {
  account_number: string;
  account_name: string;
};

export type CorrespondingAccountInfo = {
  corr_account: string;
  debit: number;
  credit: number;
};

export type ExpenseItemInfo = {
  id: string;
  code: string;
  name: string;
  parent_id?: string | null;
};

// ── Working types (plan/actual as numbers, month keys as 1-12) ──────────────

export type HeaderRow = {
  id: string;
  rowType: "header";
  sortOrder: number;
  name: string;
  format?: RowFormat;
  flowType?: FlowType | null;
};

export type DataRow = {
  id: string;
  rowType: "data";
  sortOrder: number;
  name: string;
  accountConfig: AccountConfigItem[];
  // Keyed theo period_key = year*100 + month (vd 202510) để phân biệt tháng giữa các năm.
  plan: Record<number, number>;
  actual: Record<number, number>;
  planFormulas: Record<number, string>;
  format?: RowFormat;
  flowType?: FlowType | null;
  costType?: CostType | null;
};

export type FormulaRow = {
  id: string;
  rowType: "formula";
  sortOrder: number;
  name: string;
  formula: string;
  plan: Record<number, number>;
  actual: Record<number, number>;
  format?: RowFormat;
  flowType?: FlowType | null;
};

export type FinancialRow = HeaderRow | DataRow | FormulaRow;

// ── Dashboard API types ───────────────────────────────────────────────────────

export type FlowRowSummary = {
  name: string;
  plan: Record<number, number>;
  actual: Record<number, number>;
  plan_total: number;
  actual_total: number;
  achievement_pct: number;
};

export type MonthlyFlowPoint = {
  year: number;
  month: number;
  thu_plan: number;
  thu_actual: number;
  chi_plan: number;
  chi_actual: number;
  net_plan: number;
  net_actual: number;
};

export type DashboardOut = {
  plan_id: string;
  thu_rows: FlowRowSummary[];
  chi_rows: FlowRowSummary[];
  total_thu_plan: number;
  total_thu_actual: number;
  total_chi_plan: number;
  total_chi_actual: number;
  net_plan: number;
  net_actual: number;
  monthly: MonthlyFlowPoint[];
};

// ── Break-even API types ──────────────────────────────────────────────────────

export type BreakEvenOut = {
  plan_id: string;
  bep: number;
  mos_pct: number | null;
  actual_ytd: number;
  status: "achieved" | "not_achieved" | "no_data";
  fc_annual: number;
  vc_annual: number;
  vc_ratio: number;
  cumulative_monthly: Array<{
    month: number;
    revenue_plan: number;
    revenue_actual: number;
    cumulative_plan: number;
    cumulative_actual: number;
    bep: number;
  }>;
  fc_breakdown: Array<{ name: string; amount: number; pct: number }>;
  vc_breakdown: Array<{ name: string; amount: number; pct: number }>;
  sensitivity: Array<{ fc_adj_pct: number; bep: number }>;
};
