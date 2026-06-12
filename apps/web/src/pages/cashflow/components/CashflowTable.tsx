import type { CashflowTransactionPage, CashflowFilter } from "../../../types/cashflow";
import { formatVND } from "../utils";

type Props = {
  data: CashflowTransactionPage | undefined;
  loading: boolean;
  error: boolean;
  filter: CashflowFilter;
  onPageChange: (page: number) => void;
  onRetry: () => void;
};

const COL_HEADERS = [
  "Ngày giờ", "Người tạo", "Loại", "Danh mục",
  "Quỹ", "Khách hàng", "Nhà cung cấp", "Hợp đồng", "Hóa đơn",
  "Số tiền", "Mô tả", "Ghi chú quan trọng",
];
// +1 checkbox + 1 actions = COL_HEADERS.length + 2
const TOTAL_COLS = COL_HEADERS.length + 2;

function formatDateTime(dateStr: string): string {
  const d = new Date(dateStr);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${hh}:${mm} ${dd}/${mo}/${yyyy}`;
}

function groupKey(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function SkeletonRow() {
  return (
    <tr>
      <td><div className="skeleton-line" style={{ width: 16 }} /></td>
      {COL_HEADERS.map((h) => (
        <td key={h}><div className="skeleton-line" /></td>
      ))}
      <td />
    </tr>
  );
}

export function CashflowTable({ data, loading, error, filter, onPageChange, onRetry }: Props) {
  if (error) {
    return (
      <div className="state-error">
        <div className="state-error-icon">⚠</div>
        <p>Lỗi kết nối dữ liệu.</p>
        <button onClick={onRetry}>↺ Thử lại</button>
      </div>
    );
  }

  const page = filter.page ?? 1;
  const pageSize = filter.page_size ?? 50;
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / pageSize);

  const rows: React.ReactNode[] = [];
  if (!loading && data && data.total > 0) {
    let lastGroup = "";
    data.items.forEach((tx, i) => {
      const grp = groupKey(tx.ref_date);
      if (grp !== lastGroup) {
        lastGroup = grp;
        rows.push(
          <tr key={`grp-${grp}`} className="date-group-row">
            <td colSpan={TOTAL_COLS}>
              <span className="date-group-icon">📅</span> {grp}
            </td>
          </tr>
        );
      }
      const isInflow = tx.flow_type === "inflow";
      rows.push(
        <tr key={`${tx.ref_date}-${String(tx.amount)}-${i}`}>
          <td><input type="checkbox" /></td>
          <td className="nowrap">{formatDateTime(tx.ref_date)}</td>
          <td>{tx.created_by ?? "—"}</td>
          <td>
            <span className={`flow-badge flow-badge--${isInflow ? "thu" : "chi"}`}>
              {isInflow ? "Thu" : "Chi"}
            </span>
          </td>
          <td>{tx.category_name ?? "—"}</td>
          <td>{tx.fund_name ?? "—"}</td>
          <td>{tx.customer_name ?? "—"}</td>
          <td>{tx.supplier_name ?? "—"}</td>
          <td>{tx.contract_code ?? "—"}</td>
          <td>{tx.invoice_no ?? "—"}</td>
          <td className={isInflow ? "amount-positive" : "amount-negative"}>
            {isInflow ? "+" : "-"}{formatVND(tx.amount)}
          </td>
          <td className="cell-desc">{tx.description ?? "—"}</td>
          <td>{tx.note ?? "—"}</td>
          <td className="action-cell">
            <button disabled className="icon-btn" title="Chỉnh sửa">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
            </button>
            <button disabled className="icon-btn icon-btn--danger" title="Xóa">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                <path d="M10 11v6M14 11v6" />
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
              </svg>
            </button>
          </td>
        </tr>
      );
    });
  }

  // Card-view cho điện thoại — render từ CÙNG dữ liệu, CSS ẩn bảng/hiện card ở ≤768px.
  const kv = (k: string, v?: string | null) =>
    v ? (
      <div className="tx-card-row">
        <span className="tx-card-k">{k}</span>
        <span className="tx-card-v">{v}</span>
      </div>
    ) : null;
  const cards: React.ReactNode[] = [];
  if (!loading && data && data.total > 0) {
    let lastG = "";
    data.items.forEach((tx, i) => {
      const grp = groupKey(tx.ref_date);
      if (grp !== lastG) {
        lastG = grp;
        cards.push(
          <div key={`cg-${grp}`} className="tx-card-group">
            <span className="date-group-icon">📅</span> {grp}
          </div>
        );
      }
      const isInflow = tx.flow_type === "inflow";
      cards.push(
        <div key={`c-${tx.ref_date}-${String(tx.amount)}-${i}`} className="tx-card">
          <div className="tx-card-head">
            <span className={`flow-badge flow-badge--${isInflow ? "thu" : "chi"}`}>{isInflow ? "Thu" : "Chi"}</span>
            <span className={isInflow ? "amount-positive" : "amount-negative"}>
              {isInflow ? "+" : "-"}{formatVND(tx.amount)}
            </span>
          </div>
          <div className="tx-card-date">{formatDateTime(tx.ref_date)}</div>
          <div className="tx-card-body">
            {kv("Danh mục", tx.category_name)}
            {kv("Quỹ", tx.fund_name)}
            {kv("Khách hàng", tx.customer_name)}
            {kv("Nhà cung cấp", tx.supplier_name)}
            {kv("Hợp đồng", tx.contract_code)}
            {kv("Hóa đơn", tx.invoice_no)}
            {kv("Người tạo", tx.created_by)}
            {kv("Mô tả", tx.description)}
            {kv("Ghi chú", tx.note)}
          </div>
        </div>
      );
    });
  }

  return (
    <div className="data-table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th style={{ width: 36 }}><input type="checkbox" /></th>
            {COL_HEADERS.map((h) => <th key={h}>{h}</th>)}
            <th style={{ width: 64 }} />
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: 8 }).map((_, i) => <SkeletonRow key={i} />)
            : rows.length === 0
              ? (
                <tr>
                  <td colSpan={TOTAL_COLS} className="table-empty">
                    <div className="table-empty-icon">📋</div>
                    Chưa có giao dịch nào
                  </td>
                </tr>
              )
              : rows}
        </tbody>
      </table>

      <div className="tx-cards">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="tx-card">
              <div className="skeleton-line" style={{ width: 120, marginBottom: 8 }} />
              <div className="skeleton-line" />
            </div>
          ))
        ) : cards.length === 0 ? (
          <div className="tx-cards-empty">
            <div className="table-empty-icon">📋</div>
            Chưa có giao dịch nào
          </div>
        ) : (
          cards
        )}
      </div>

      {total > pageSize && (
        <div className="pagination">
          <button disabled={page <= 1} onClick={() => onPageChange(page - 1)}>‹</button>
          <span>Trang {page} / {totalPages} — {total.toLocaleString("vi-VN")} giao dịch</span>
          <button disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>›</button>
        </div>
      )}
    </div>
  );
}
