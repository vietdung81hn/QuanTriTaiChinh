import { useQuery } from "@tanstack/react-query";

import { DebtSummaryCards } from "./DebtSummaryCards";
import { fetchDebtSummary, fetchDebtItems } from "./api";
import { formatVND } from "../cashflow/utils";
import type { DebtFilter, DebtItem } from "../../types/debt";

type Props = {
  filter: DebtFilter;
  onFilterChange: (updates: Partial<DebtFilter>) => void;
  tenantId?: string;
};

const COL_HEADERS = [
  "Ngày tạo", "Người tạo", "Loại", "Trạng thái",
  "Hợp đồng", "Số CT", "Khách hàng / NCC",
  "Giá trị", "Sau ĐC", "Đã thanh toán", "Còn lại",
  "Hạn thanh toán",
  "Mô tả", "Ghi chú",
];
const TOTAL_COLS = 1 + COL_HEADERS.length + 1; // checkbox + data + actions

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  const dd = String(d.getDate()).padStart(2, "0");
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mo}/${d.getFullYear()}`;
}

function DebtTypeBadge({ value }: { value: DebtItem["debt_type"] }) {
  return (
    <span className={`flow-badge flow-badge--${value === "receivable" ? "thu" : "chi"}`}>
      {value === "receivable" ? "Phải thu" : "Phải trả"}
    </span>
  );
}

function StatusBadge({ value }: { value: DebtItem["status"] }) {
  const map: Record<DebtItem["status"], { label: string; cls: string }> = {
    outstanding: { label: "Đang nợ", cls: "badge-warning" },
    paid:        { label: "Đã TT",   cls: "badge-success" },
    overdue:     { label: "Quá hạn", cls: "badge-danger" },
  };
  const { label, cls } = map[value];
  return <span className={`flow-badge ${cls}`}>{label}</span>;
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

export function DebtTableTab({ filter, onFilterChange, tenantId }: Props) {
  const summaryQuery = useQuery({
    queryKey: [
      "debt-summary",
      filter.debt_type,
      filter.account_object_id,
      filter.year,
      filter.month,
      filter.date_from,
      filter.date_to,
      filter.status,
      filter.q,
      tenantId,
    ],
    queryFn: () => fetchDebtSummary(filter, tenantId),
  });

  const itemsQuery = useQuery({
    queryKey: ["debt-items", filter, tenantId],
    queryFn: () => fetchDebtItems(filter, tenantId),
  });

  if (itemsQuery.isError) {
    return (
      <div>
        <DebtSummaryCards data={summaryQuery.data} loading={summaryQuery.isLoading} />
        <div className="state-error">
          <div className="state-error-icon">⚠</div>
          <p>Lỗi kết nối dữ liệu.</p>
          <button onClick={() => { summaryQuery.refetch(); itemsQuery.refetch(); }}>
            ↺ Làm mới
          </button>
        </div>
      </div>
    );
  }

  const page = filter.page ?? 1;
  const pageSize = filter.page_size ?? 50;
  const total = itemsQuery.data?.total ?? 0;
  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="tab-content">
      <DebtSummaryCards data={summaryQuery.data} loading={summaryQuery.isLoading} />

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
            {itemsQuery.isLoading
              ? Array.from({ length: 8 }).map((_, i) => <SkeletonRow key={i} />)
              : !itemsQuery.data || itemsQuery.data.total === 0
                ? (
                  <tr>
                    <td colSpan={TOTAL_COLS} className="table-empty">
                      <div className="table-empty-icon">📋</div>
                      Chưa có công nợ nào
                    </td>
                  </tr>
                )
                : itemsQuery.data.items.map((item, i) => (
                  <tr key={`${item.row_key}-${i}`}>
                    <td><input type="checkbox" /></td>
                    <td className="nowrap">{formatDate(item.ref_date)}</td>
                    <td>{item.created_by ?? "—"}</td>
                    <td><DebtTypeBadge value={item.debt_type} /></td>
                    <td><StatusBadge value={item.status} /></td>
                    <td>{item.contract_code ?? "—"}</td>
                    <td>{item.ref_no ?? "—"}</td>
                    <td>{item.account_object_name ?? "—"}</td>
                    <td className="amount-positive">{formatVND(item.amount)}</td>
                    <td>—</td>
                    <td>{formatVND(item.paid_amount)}</td>
                    <td className={Number(item.remaining) > 0 ? "amount-positive" : ""}>
                      {formatVND(item.remaining)}
                    </td>
                    <td className={item.status === "overdue" ? "amount-negative nowrap" : "nowrap"}>
                      {formatDate(item.due_date)}
                    </td>
                    <td className="cell-desc">{item.description ?? "—"}</td>
                    <td className="cell-desc">{item.note ?? "—"}</td>
                    <td className="action-cell">
                      <button disabled className="icon-btn" title="Chỉnh sửa">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))
            }
          </tbody>
        </table>

        {total > pageSize && (
          <div className="pagination">
            <button disabled={page <= 1} onClick={() => onFilterChange({ page: page - 1 })}>‹</button>
            <span>Trang {page} / {totalPages} — {total.toLocaleString("vi-VN")} bản ghi</span>
            <button disabled={page >= totalPages} onClick={() => onFilterChange({ page: page + 1 })}>›</button>
          </div>
        )}
      </div>
    </div>
  );
}
