import type { FinancialStatementFilters } from "../../types/financialStatements";

type Props = {
  filters: FinancialStatementFilters;
  loading: boolean;
  onChange: (filters: FinancialStatementFilters) => void;
  onReload: () => void;
};

export function FinancialStatementFilterBar({ filters, loading, onChange, onReload }: Props) {
  function update<K extends keyof FinancialStatementFilters>(key: K, value: FinancialStatementFilters[K]) {
    onChange({ ...filters, [key]: value });
  }

  return (
    <div className="fs-filter-bar">
      <label>
        <span>Năm tài chính</span>
        <input
          type="number"
          min={1900}
          max={9999}
          value={filters.year}
          onChange={(event) => update("year", Number(event.target.value) || filters.year)}
        />
      </label>
      <label>
        <span>Từ ngày</span>
        <input type="date" value={filters.from_date} onChange={(event) => update("from_date", event.target.value)} />
      </label>
      <label>
        <span>Đến ngày</span>
        <input type="date" value={filters.to_date} onChange={(event) => update("to_date", event.target.value)} />
      </label>
      <label className="fs-check">
        <input
          type="checkbox"
          checked={filters.include_dependent_branch}
          onChange={(event) => update("include_dependent_branch", event.target.checked)}
        />
        <span>Gồm chi nhánh phụ thuộc</span>
      </label>
      <label className="fs-check">
        <input
          type="checkbox"
          checked={filters.is_working_with_management_book}
          onChange={(event) => update("is_working_with_management_book", event.target.checked)}
        />
        <span>Sổ quản trị</span>
      </label>
      <button type="button" className="btn-primary" onClick={onReload} disabled={loading}>
        {loading ? "Đang tải..." : "Tải dữ liệu"}
      </button>
    </div>
  );
}

