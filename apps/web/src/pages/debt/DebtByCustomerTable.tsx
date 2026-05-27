import { useState } from "react";
import type { DebtByCustomer } from "../../types/debt";
import { formatVND } from "../cashflow/utils";

type SupplEntry = { thang_tt: string; so_tien_tt: string; nguyen_te: string; so_tien_nt: string };

const CURRENCIES = ["VND", "USD", "EUR", "JPY", "CNY"];

type Props = {
  data: DebtByCustomer[] | undefined;
  loading: boolean;
  year: number;
  targetPeriod: string | null;
  supplMap: Record<string, SupplEntry>;
  onSave: (accountObjectId: string, soTienTt: string, nguyenTe: string, soTienNt: string) => Promise<void>;
};

const HEADERS: { label: string; color?: string }[] = [
  { label: "Khách hàng" },
  { label: "Dư nợ đầu kỳ" },
  { label: "NT đầu kỳ" },
  { label: "Phát sinh trong kỳ" },
  { label: "NT phát sinh" },
  { label: "Đã thu trong kỳ",  color: "#22c55e" },
  { label: "NT đã thu" },
  { label: "Dư nợ cuối kỳ",   color: "#2563eb" },
  { label: "Tháng TT",        color: "#7c3aed" },
  { label: "Nguyên tệ",       color: "#7c3aed" },
  { label: "Số tiền NT",      color: "#7c3aed" },
  { label: "Số tiền TT",      color: "#7c3aed" },
];
const TOTAL_COLS = HEADERS.length;

function fmtPeriod(period: string | null): string {
  if (!period) return "—";
  const [yyyy, mm] = period.split("-");
  return `${mm}/${yyyy}`;
}

function SkeletonRow() {
  return (
    <tr>
      {HEADERS.map((h) => (
        <td key={h.label}><div className="skeleton-line" /></td>
      ))}
    </tr>
  );
}


export function DebtByCustomerTable({ data, loading, year, targetPeriod, supplMap, onSave }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNguyenTe, setEditNguyenTe] = useState("VND");
  const [editSoTienNt, setEditSoTienNt] = useState("");
  const [editSoTienTt, setEditSoTienTt] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  function startEdit(id: string) {
    if (!targetPeriod) return;
    const s = supplMap[id];
    setEditingId(id);
    setEditNguyenTe(s?.nguyen_te || "VND");
    setEditSoTienNt(s?.so_tien_nt ?? "");
    setEditSoTienTt(s?.so_tien_tt ?? "");
    setSaveError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setSaveError(null);
  }

  async function commitEdit(id: string) {
    setSaving(true);
    try {
      await onSave(id, editSoTienTt, editNguyenTe, editSoTienNt);
      setEditingId(null);
      setSaveError(null);
    } catch {
      setSaveError("Lưu thất bại, vui lòng thử lại");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="data-table-wrap">
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
        <span style={{ fontSize: 15, fontWeight: 600 }}>👤 Dư Nợ Phải Thu Theo Khách Hàng</span>
        <span
          style={{
            fontSize: 12,
            fontWeight: 600,
            background: "#dbeafe",
            color: "#1d4ed8",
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
                    Không có dữ liệu phải thu
                  </td>
                </tr>
              )
              : data.map((row) => {
                const isEditing = editingId === row.account_object_id;
                const supp = supplMap[row.account_object_id];
                return (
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
                    <td style={{ color: "#7c3aed" }}>
                      <span style={{ opacity: targetPeriod ? 1 : 0.4 }}>
                        {fmtPeriod(targetPeriod)}
                      </span>
                    </td>
                    <td
                      onClick={() => !isEditing && startEdit(row.account_object_id)}
                      style={{ cursor: isEditing ? "default" : targetPeriod ? "pointer" : "default", color: "#7c3aed" }}
                    >
                      {isEditing ? (
                        <select
                          value={editNguyenTe}
                          onChange={e => setEditNguyenTe(e.target.value)}
                          style={{ fontSize: 12 }}
                        >
                          {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                      ) : (
                        <span style={{ opacity: supp?.nguyen_te ? 1 : 0.4 }}>
                          {supp?.nguyen_te || "—"}
                        </span>
                      )}
                    </td>
                    <td
                      onClick={() => !isEditing && startEdit(row.account_object_id)}
                      style={{ cursor: isEditing ? "default" : targetPeriod ? "pointer" : "default", color: "#7c3aed" }}
                    >
                      {isEditing ? (
                        <input
                          type="number"
                          value={editSoTienNt}
                          onChange={e => setEditSoTienNt(e.target.value)}
                          placeholder="0"
                          style={{ width: 90, fontSize: 12 }}
                          onKeyDown={e => {
                            if (e.key === "Enter") commitEdit(row.account_object_id);
                            if (e.key === "Escape") cancelEdit();
                          }}
                        />
                      ) : (
                        <span style={{ opacity: supp?.so_tien_nt ? 1 : 0.4 }}>
                          {supp?.so_tien_nt ? Number(supp.so_tien_nt).toLocaleString() : "—"}
                        </span>
                      )}
                    </td>
                    <td
                      onClick={() => !isEditing && startEdit(row.account_object_id)}
                      style={{ cursor: isEditing && targetPeriod ? "default" : targetPeriod ? "pointer" : "default", color: "#7c3aed" }}
                    >
                      {isEditing ? (
                        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                          <input
                            type="number"
                            value={editSoTienTt}
                            onChange={e => setEditSoTienTt(e.target.value)}
                            placeholder="0"
                            style={{ width: 110, fontSize: 12 }}
                            onKeyDown={e => {
                              if (e.key === "Enter") commitEdit(row.account_object_id);
                              if (e.key === "Escape") cancelEdit();
                            }}
                          />
                          <button
                            onClick={() => commitEdit(row.account_object_id)}
                            disabled={saving}
                            style={{ fontSize: 12, padding: "2px 6px", cursor: "pointer", background: "#dcfce7", color: "#16a34a", border: "1px solid #86efac", borderRadius: 4, height: "auto" }}
                          >
                            {saving ? "…" : "✓"}
                          </button>
                          <button
                            onClick={cancelEdit}
                            style={{ fontSize: 12, padding: "2px 6px", cursor: "pointer", background: "#f9fafb", color: "#6b7280", border: "1px solid #d1d5db", borderRadius: 4, height: "auto" }}
                          >
                            ✕
                          </button>
                          {saveError && (
                            <div style={{ color: "#ef4444", fontSize: 11 }}>{saveError}</div>
                          )}
                        </div>
                      ) : (
                        <span style={{ opacity: supp?.so_tien_tt ? 1 : 0.4 }}>
                          {supp?.so_tien_tt ? formatVND(supp.so_tien_tt) : "—"}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
          }
        </tbody>
      </table>
    </div>
  );
}
