import type { DebtByCustomer } from "../../types/debt";
import { formatVND } from "../cashflow/utils";

type Props = {
  data: DebtByCustomer[] | undefined;
  loading: boolean;
  year: number;
};

const HEADERS: { label: string; color?: string }[] = [
  { label: "Nhà cung cấp" },
  { label: "Dư nợ đầu kỳ" },
  { label: "NT đầu kỳ" },
  { label: "Phát sinh trong kỳ" },
  { label: "NT phát sinh" },
  { label: "Đã trả trong kỳ", color: "#22c55e" },
  { label: "NT đã trả" },
  { label: "Dư nợ cuối kỳ",  color: "#2563eb" },
  { label: "Dư nợ cuối kỳ NT" },
];
const TOTAL_COLS = HEADERS.length;

function SkeletonRow() {
  return (
    <tr>
      {HEADERS.map((h) => (
        <td key={h.label}><div className="skeleton-line" /></td>
      ))}
    </tr>
  );
}

export function DebtBySupplierTable({ data, loading, year }: Props) {
  return (
    <div className="data-table-wrap">
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
        <span style={{ fontSize: 15, fontWeight: 600 }}>📦 Dư Nợ Phải Trả Theo Nhà Cung Cấp</span>
        <span
          style={{
            fontSize: 12,
            fontWeight: 600,
            background: "#ffedd5",
            color: "#c2410c",
            borderRadius: 12,
            padding: "2px 10px",
          }}
        >
          Năm {year}
        </span>
      </div>

      <table className="data-table">
        <thead>
          <tr>
            {HEADERS.map((h) => (
              <th key={h.label} style={h.color ? { color: h.color } : undefined}>
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)
            : !data || data.length === 0
              ? (
                <tr>
                  <td colSpan={TOTAL_COLS} className="table-empty">
                    <div className="table-empty-icon">📋</div>
                    Không có dữ liệu phải trả
                  </td>
                </tr>
              )
              : data.map((row) => (
                <tr key={row.account_object_id}>
                  <td style={{ fontWeight: 500 }}>{row.account_object_name}</td>
                  <td style={{ color: "#6b7280", textDecoration: "underline" }}>
                    {formatVND(row.opening_balance)}
                  </td>
                  <td style={{ color: "#6b7280" }}>
                    {Number(row.opening_balance_oc).toLocaleString("vi-VN")}
                  </td>
                  <td style={{ color: "#6b7280", textDecoration: "underline" }}>
                    {formatVND(row.incurred)}
                  </td>
                  <td style={{ color: "#6b7280" }}>
                    {Number(row.incurred_oc).toLocaleString("vi-VN")}
                  </td>
                  <td>{Number(row.collected) > 0 ? formatVND(row.collected) : "-"}</td>
                  <td style={{ color: "#6b7280" }}>
                    {Number(row.collected_oc) > 0 ? Number(row.collected_oc).toLocaleString("vi-VN") : "-"}
                  </td>
                  <td style={{ fontWeight: 700, color: "#2563eb" }}>
                    {formatVND(row.closing_balance)}
                  </td>
                  <td style={{ color: "#6b7280" }}>
                    {Number(row.closing_balance_oc ?? 0).toLocaleString("vi-VN")}
                  </td>
                </tr>
              ))
          }
        </tbody>
      </table>
    </div>
  );
}
