import type { CashflowFilter, CashflowCategory, CashflowFund } from "../../types/cashflow";

type Props = {
  filter: CashflowFilter;
  categories: CashflowCategory[];
  funds: CashflowFund[];
  onChange: (updates: Partial<CashflowFilter>) => void;
};

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 5 }, (_, i) => CURRENT_YEAR - i);
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

const EMPTY_FILTERS: Partial<CashflowFilter> = {
  q: undefined,
  type: "all",
  category_id: undefined,
  fund_id: undefined,
  year: CURRENT_YEAR,
  month: undefined,
  date_from: undefined,
  date_to: undefined,
  group: undefined,
  created_by: undefined,
};

function hasActiveFilters(filter: CashflowFilter): boolean {
  return !!(
    filter.q || filter.type !== "all" || filter.category_id || filter.fund_id ||
    filter.date_from || filter.date_to || filter.group || filter.created_by ||
    !!filter.month || (filter.year !== undefined && filter.year !== CURRENT_YEAR)
  );
}

export function CashflowFilterBar({ filter, categories, funds, onChange }: Props) {
  return (
    <div className="cashflow-filter-bar">
      <input
        type="text"
        className="filter-search"
        placeholder="Tìm kiếm giao dịch..."
        value={filter.q ?? ""}
        onChange={(e) => onChange({ q: e.target.value || undefined })}
      />

      <select
        value={filter.type ?? "all"}
        onChange={(e) => onChange({ type: e.target.value as CashflowFilter["type"] })}
      >
        <option value="all">Tất cả loại</option>
        <option value="inflow">Thu</option>
        <option value="outflow">Chi</option>
      </select>

      <select
        value={filter.category_id ?? ""}
        onChange={(e) => onChange({ category_id: e.target.value ? Number(e.target.value) : undefined })}
      >
        <option value="">Tất cả danh mục</option>
        {categories.map((c) => (
          <option key={c.category_id} value={c.category_id}>
            {c.category_name}
          </option>
        ))}
      </select>

      <select
        value={filter.fund_id ?? ""}
        onChange={(e) => onChange({ fund_id: e.target.value || undefined })}
      >
        <option value="">Tất cả quỹ</option>
        {funds.map((f) => (
          <option key={f.fund_id} value={f.fund_id}>
            {f.fund_name}
          </option>
        ))}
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
        onChange={(e) => onChange({ month: e.target.value ? Number(e.target.value) : undefined, date_from: undefined, date_to: undefined })}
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

      <input
        type="text"
        className="filter-short"
        placeholder="Tất cả nhóm"
        value={filter.group ?? ""}
        onChange={(e) => onChange({ group: e.target.value || undefined })}
      />

      <input
        type="text"
        className="filter-short"
        placeholder="Tất cả người tạo"
        value={filter.created_by ?? ""}
        onChange={(e) => onChange({ created_by: e.target.value || undefined })}
      />

      {hasActiveFilters(filter) && (
        <button className="filter-clear" onClick={() => onChange(EMPTY_FILTERS)}>
          × Xóa lọc
        </button>
      )}

      <div className="filter-spacer" />

      <div className="view-toggle">
        <button className="view-toggle-btn view-toggle-btn--active" title="Danh sách" disabled>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
        </button>
        <button className="view-toggle-btn" title="Lưới" disabled>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
        </button>
        <button className="view-toggle-btn" title="Bảng" disabled>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="9" x2="9" y2="21"/></svg>
        </button>
      </div>
    </div>
  );
}
