export type FinancialStatementCode = "B01a-DNN" | "B02-DNN" | "B03-DNN" | "F01-DNN";

export type FinancialStatementCatalogItem = {
  code: FinancialStatementCode;
  title: string;
  available: boolean;
  source_report_type: string | null;
  source_name: string | null;
  saved_report_count: number;
};

export type FinancialStatementCatalog = {
  items: FinancialStatementCatalogItem[];
};

export type FinancialStatementColumn = {
  key: string;
  label: string;
  type: "text" | "amount" | "number" | "percent";
  width: number;
  align: "left" | "center" | "right";
  group: string | null;
};

export type FinancialStatementRow = {
  key: string;
  kind: "section" | "detail" | "subtotal" | "total";
  level: number;
  label: string;
  code: string | null;
  note: string | null;
  account_number: string | null;
  values: Record<string, string | number | null>;
  source: Record<string, string | number | boolean | null>;
};

export type FinancialStatementReport = {
  report_code: FinancialStatementCode;
  title: string;
  subtitle: string;
  method_note: string | null;
  columns: FinancialStatementColumn[];
  rows: FinancialStatementRow[];
  source: {
    procedure: string;
    generated_at: string;
    report_type: string | null;
  };
};

export type FinancialStatementFilters = {
  year: number;
  from_date: string;
  to_date: string;
  include_dependent_branch: boolean;
  is_similar_branch: boolean;
  is_working_with_management_book: boolean;
  is_balance_both_side: boolean;
};

