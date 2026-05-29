import { useState } from "react";
import { Camera, X } from "lucide-react";
import { ApiError } from "../../../lib/api";
import type { MarketingScenario } from "../../../types/marketing";
import { createBaseline } from "../api";

type Props = {
  year: number;
  existingBaseline: MarketingScenario | null;
  tenantId?: string;
  onClose: () => void;
  onSaved: (sc: MarketingScenario) => void;
};

export function BaselineSnapshotDialog({ year, existingBaseline, tenantId, onClose, onSaved }: Props) {
  const defaultName = existingBaseline
    ? `Baseline ${year} v${existingBaseline.version + 1}`
    : `Baseline ${year} v1`;
  const [name, setName] = useState(defaultName);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function handleConfirm() {
    const trimmed = name.trim();
    if (!trimmed) {
      setErr("Tên baseline không được để trống.");
      return;
    }
    setSaving(true);
    setErr(null);
    try {
      const sc = await createBaseline({ year, name: trimmed }, tenantId);
      onSaved(sc);
    } catch (e) {
      if (e instanceof ApiError && e.code === "baseline_conflict") {
        setErr(
          `Đã có baseline cho năm ${year}. Hãy bỏ flag baseline cũ (hoặc đổi năm) rồi thử lại.`
        );
      } else if (e instanceof ApiError && e.code === "name_conflict") {
        setErr("Tên đã trùng với 1 scenario khác. Đổi tên rồi thử lại.");
      } else {
        setErr("Tạo baseline thất bại.");
      }
    } finally {
      setSaving(false);
    }
  }

  const inputCls = "w-full h-9 rounded-lg border border-gray-300 px-3 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
        <div className="flex items-baseline justify-between mb-4">
          <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
            <Camera size={18} /> Chốt Baseline {year}
          </h3>
          <button onClick={onClose} style={{ background: "transparent", color: "#6b7280", height: "auto" }}>
            <X size={16} />
          </button>
        </div>
        <p className="text-sm text-gray-600 mb-4">
          Snapshot toàn bộ kế hoạch (revenue_plan, spend_plan) của năm <strong>{year}</strong> vào
          1 scenario được flag <em>Baseline</em>. Mọi thay đổi kế hoạch sau này sẽ được so với baseline này.
        </p>
        {existingBaseline && (
          <div className="mb-4 bg-amber-50 border border-amber-200 text-amber-800 px-3 py-2 rounded-lg text-xs">
            ⚠ Năm {year} đã có baseline: <strong>{existingBaseline.name}</strong>. Bạn cần xóa flag baseline
            của scenario cũ trước (qua tab Kịch Bản) thì mới tạo được baseline mới cho cùng năm.
          </div>
        )}
        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600 mb-4">
          Tên baseline
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputCls}
            placeholder={defaultName}
            disabled={!!existingBaseline}
          />
        </label>
        {err && <div className="mb-3 bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded text-sm">{err}</div>}
        <div className="flex justify-end gap-2">
          <button
            onClick={onClose}
            style={{ background: "#fff", color: "#374151", border: "1px solid #d1d5db", height: "auto" }}
            className="px-4 py-2 text-sm font-medium rounded-lg"
          >
            Hủy
          </button>
          <button
            onClick={handleConfirm}
            disabled={saving || !!existingBaseline}
            style={{
              background: saving || existingBaseline ? "#9ca3af" : "#2563eb",
              color: "#fff",
              height: "auto",
            }}
            className="px-4 py-2 text-sm font-semibold rounded-lg flex items-center gap-1.5"
          >
            <Camera size={13} />
            {saving ? "Đang chốt..." : "Chốt Baseline"}
          </button>
        </div>
      </div>
    </div>
  );
}
