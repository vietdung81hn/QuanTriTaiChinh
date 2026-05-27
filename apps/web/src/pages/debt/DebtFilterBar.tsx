import type { DebtFilter } from "../../types/debt";

type Props = {
  filter: DebtFilter;
  onChange: (updates: Partial<DebtFilter>) => void;
};

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 5 }, (_, i) => CURRENT_YEAR - i);
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

const EMPTY_FILTERS: Partial<DebtFilter> = {
  q: undefined,
  debt_type: "all",
  status: "all",
  account_object_id: undefined,
  year: CURRENT_YEAR,
  month: undefined,
  date_from: undefined,
  date_to: undefined,
};

function hasActiveFilters(filter: DebtFilter): boolean {
  return !!(
    filter.q ||
    (filter.debt_type && filter.debt_type !== "all") ||
    (filter.status && filter.status !== "all") ||
    filter.account_object_id ||
    filter.date_from ||
    filter.date_to ||
    !!filter.month ||
    (filter.year !== undefined && filter.year !== CURRENT_YEAR)
  );
}

export function DebtFilterBar({ filter, onChange }: Props) {
  return (
    <div className="cashflow-filter-bar">
      <input
        type="text"
        className="filter-search"
        placeholder="Tìm kiếm..."
        value={filter.q ?? ""}
        onChange={(e) => onChange({ q: e.target.value || undefined })}
      />

      <select
        value={filter.debt_type ?? "all"}
        onChange={(e) => onChange({ debt_type: e.target.value as DebtFilter["debt_type"] })}
      >
        <option value="all">Tất cả loại</option>
        <option value="receivable">Phải thu</option>
        <option value="payable">Phải trả</option>
      </select>

      <select
        value={filter.status ?? "all"}
        onChange={(e) => onChange({ status: e.target.value as DebtFilter["status"] })}
      >
        <option value="all">Tất cả trạng thái</option>
        <option value="outstanding">Đang nợ</option>
        <option value="paid">Đã thanh toán</option>
      </select>

      <select
        value={filter.year ?? ""}
        onChange={(e) => onChange({ year: e.target.value ? Number(e.target.value) : undefined })}
      >
        <option value="">Tất cả năm</option>
        {YEARS.map((y) => (
          <option key={y} value={y}>{y}</option>
        ))}
      </select>

      <select
        value={filter.month ?? ""}
        onChange={(e) =>
          onChange({
            month: e.target.value ? Number(e.target.value) : undefined,
            date_from: undefined,
            date_to: undefined,
          })
        }
      >
        <option value="">Tất cả tháng</option>
        {MONTHS.map((m) => (
          <option key={m} value={m}>Tháng {m}</option>
        ))}
      </select>

      <input
        type="date"
        className="filter-date"
        value={filter.date_from ?? ""}
        onChange={(e) => onChange({ date_from: e.target.value || undefined, month: undefined })}
      />

      <input
        type="date"
        className="filter-date"
        value={filter.date_to ?? ""}
        onChange={(e) => onChange({ date_to: e.target.value || undefined, month: undefined })}
      />

      {hasActiveFilters(filter) && (
        <button className="filter-clear" onClick={() => onChange(EMPTY_FILTERS)}>
          × Xóa lọc
        </button>
      )}

      <div className="filter-spacer" />
    </div>
  );
}
