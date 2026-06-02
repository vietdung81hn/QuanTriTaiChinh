export type ParamSpecOut = {
  key: string;
  label: string;
  type: string;
  required: boolean;
  enum_values: string[];
  default: unknown;
};

export type FilterDimensionOut = {
  key: string;
  label: string;
  type: string;
  like_allowed: boolean;
};

export type MeasureSpecOut = {
  key: string;
  label: string;
};

export type HandlerSpecOut = {
  key: string;
  name: string;
  required_permission: string;
  source: string;
  param_specs: ParamSpecOut[];
  dimensions: FilterDimensionOut[];
  aggregates: string[];
  measures: MeasureSpecOut[];
};

export type GridRowKind = "group" | "bound" | "manual" | "formula";

export type GridRowOut = {
  key: string;
  kind: GridRowKind;
  label: string;
  format: Record<string, unknown>;
  // period_key (YYYYMM) -> value. Decimal is serialized as a string by the API.
  cells: Record<string, string | number>;
  cell_formulas: Record<string, string>;
  formula: string | null;
};

export type ReportRunOut = {
  report_key: string;
  start_year: number;
  start_month: number;
  end_year: number;
  end_month: number;
  rows: GridRowOut[];
};

export type ReportListItem = {
  id: string;
  tenant_id: string | null;
  key: string;
  name: string;
  scope: string;
  required_permission: string;
  version: number;
};

export type GridCellOut = {
  row_key: string;
  year: number;
  month: number;
  value: string | number;
  formula: string | null;
};

export type GridCellUpsert = {
  row_key: string;
  year: number;
  month: number;
  value: number;
  formula: string | null;
};

export type GridSaveRequest = {
  start_year: number;
  start_month: number;
  end_year: number;
  end_month: number;
  cells: GridCellUpsert[];
};

export type GridRowDef = {
  key: string;
  kind: GridRowKind;
  label: string;
  binding?: GridRowBinding;
  formula?: string;
};

export type AdvancedConditionOperator = "eq" | "like" | "in" | "between" | "gte" | "lte";

export type AdvancedConditionLeaf = {
  dimension: string;
  operator: AdvancedConditionOperator;
  value: string | string[];
};

export type AdvancedConditionGroup = {
  op: "AND" | "OR";
  aggregate: string;
  measure_column: string;
  conditions: AdvancedConditionLeaf[];
};

export type GridRowBinding =
  | {
      handler_key: string;
      mode: "basic";
      params: Record<string, string>;
    }
  | {
      handler_key: string;
      mode: "advanced";
      conditions: AdvancedConditionGroup;
    };

export type ReportCreate = {
  key: string;
  name: string;
  scope: "global" | "tenant";
  required_permission: string;
  definition: Record<string, unknown>;
};

export type ReportUpdate = {
  name?: string;
  required_permission?: string;
  definition?: Record<string, unknown>;
};

export type ReportFull = ReportListItem & {
  definition: Record<string, unknown>;
};
