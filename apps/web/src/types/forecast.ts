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
  amounts: Record<number, string>; // period_key (YYYYMM) → planned
  actuals: Record<number, string>; // period_key (YYYYMM) → actual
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

export type ForecastRowOut = ForecastDataRowOut | ForecastSumRowOut | ForecastFormulaRowOut;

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
  amounts: Record<number, number>; // period_key (YYYYMM) → planned
  actuals: Record<number, number>; // period_key (YYYYMM) → actual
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

export type ForecastRow = DataRow | SumRow | FormulaRow;
