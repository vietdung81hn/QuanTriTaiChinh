export type ListItemInfo = {
  list_item_id: string;
  list_item_code: string;
  list_item_name: string;
};

export type ForecastDataRowOut = {
  id: string;
  sort_order: number;
  row_type: "data";
  list_item_id: string;
  list_item_name: string;
  amounts: Record<number, string>; // period_key (YYYYMM) → planned (cached value)
  actuals: Record<number, string>; // period_key (YYYYMM) → actual
  formulas?: Record<number, string>; // period_key → Excel formula "=…" for KH cells
  flow_type?: "thu" | "chi" | null;
};

export type ForecastSumRowOut = {
  id: string;
  sort_order: number;
  row_type: "sum";
  label: string;
  use_range: boolean;
  excluded_row_ids: string[];
  flow_type: "thu" | "chi" | null;
};

export type ForecastFormulaRowOut = {
  id: string;
  sort_order: number;
  row_type: "formula";
  label: string;
  formula: string;
  flow_type: "thu" | "chi" | null;
};

export type ForecastCustomRowOut = {
  id: string;
  sort_order: number;
  row_type: "custom";
  label: string;
  amounts: Record<number, string>;
  formulas?: Record<number, string>;
  actuals?: Record<number, string>; // period_key → manual TT value
  actual_formulas?: Record<number, string>; // period_key → Excel formula for TT cell
  flow_type?: "thu" | "chi" | null;
};

export type ForecastRowOut = ForecastDataRowOut | ForecastSumRowOut | ForecastFormulaRowOut | ForecastCustomRowOut;

export type ForecastPlanOut = {
  start_year: number;
  start_month: number;
  end_year: number;
  end_month: number;
  rows: ForecastRowOut[];
};

// Frontend working types (amounts as numbers)
export type DataRow = {
  id: string;
  rowType: "data";
  sortOrder: number;
  listItemId: string;
  listItemName: string;
  amounts: Record<number, number>; // period_key (YYYYMM) → planned (cached value)
  actuals: Record<number, number>; // period_key (YYYYMM) → actual
  formulas: Record<number, string>; // period_key → Excel formula "=…" for KH cells
  flowType?: "thu" | "chi" | null; // optional per-row override; falls back to group SUM flow
};

export type SumRow = {
  id: string;
  rowType: "sum";
  sortOrder: number;
  label: string;
  useRange: boolean;
  excludedRowIds: string[];
  flowType: "thu" | "chi" | null;
};

export type FormulaRow = {
  id: string;
  rowType: "formula";
  sortOrder: number;
  label: string;
  formula: string;
  flowType: "thu" | "chi" | null;
};

export type CustomRow = {
  id: string;
  rowType: "custom";
  sortOrder: number;
  label: string;
  amounts: Record<number, number>;
  formulas: Record<number, string>;
  actuals: Record<number, number>; // period_key → manual TT value
  actualFormulas: Record<number, string>; // period_key → Excel formula for TT cell
  flowType?: "thu" | "chi" | null; // optional per-row override; falls back to group SUM flow
};

export type ForecastRow = DataRow | SumRow | FormulaRow | CustomRow;
