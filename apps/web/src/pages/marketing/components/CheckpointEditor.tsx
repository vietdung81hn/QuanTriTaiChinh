import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { KpiCheckpoint } from "../../../types/marketing";
import { deleteCheckpoint, fetchCheckpoints, upsertCheckpoint } from "../api";
import { fmtMoney, type CurrencyMode } from "./currency";

type Props = {
  appId: string;
  year: number;
  tenantId?: string;
  currency: CurrencyMode;
};

const COMMON_CUTOFFS = [9, 16, 23];

type DraftRow = {
  month: string;
  cutoff_day: string;
  actual_value: string;
  plan_per_day: string;
  note: string;
};

const EMPTY_DRAFT: DraftRow = {
  month: "",
  cutoff_day: "",
  actual_value: "0",
  plan_per_day: "",
  note: "",
};

export function CheckpointEditor({ appId, year, tenantId, currency }: Props) {
  const [items, setItems] = useState<KpiCheckpoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftRow>(EMPTY_DRAFT);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetchCheckpoints(appId, year, tenantId)
      .then(setItems)
      .catch(() => setError("Không tải được checkpoint"))
      .finally(() => setLoading(false));
  }, [appId, year, tenantId]);

  async function handleAdd() {
    const month = parseInt(draft.month);
    const cutoff = parseInt(draft.cutoff_day);
    if (!(month >= 1 && month <= 12)) {
      setError("Tháng phải từ 1–12");
      return;
    }
    if (!(cutoff >= 1 && cutoff <= 31)) {
      setError("Ngày cắt phải từ 1–31");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const isOc = currency === "oc";
      const saved = await upsertCheckpoint(
        {
          app_id: appId,
          year,
          month,
          cutoff_day: cutoff,
          actual_value: isOc ? "0" : (draft.actual_value || "0"),
          actual_value_oc: isOc ? (draft.actual_value || "0") : null,
          plan_per_day: draft.plan_per_day || null,
          note: draft.note.trim() || null,
        },
        tenantId,
      );
      // Replace if same key, else insert
      setItems((prev) => {
        const without = prev.filter(
          (p) => !(p.month === saved.month && p.cutoff_day === saved.cutoff_day),
        );
        return [...without, saved].sort((a, b) =>
          a.month !== b.month ? a.month - b.month : a.cutoff_day - b.cutoff_day,
        );
      });
      setDraft(EMPTY_DRAFT);
    } catch {
      setError("Lưu checkpoint thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Xóa checkpoint này?")) return;
    try {
      await deleteCheckpoint(id, tenantId);
      setItems((prev) => prev.filter((c) => c.id !== id));
    } catch {
      setError("Xóa thất bại");
    }
  }

  const inputCls =
    "h-8 rounded border border-gray-200 px-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 bg-white";

  return (
    <div className="border border-slate-200 rounded-lg bg-slate-50 p-3">
      <div className="flex items-baseline justify-between mb-3">
        <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
          Checkpoint giữa tháng ({currency === "vnd" ? "VND" : "Nguyên tệ"})
        </p>
        <span className="text-[10px] text-slate-400">
          % Đạt = actual / (plan/day × ngày cắt) × 100
        </span>
      </div>

      {error && (
        <div className="mb-2 bg-red-50 border border-red-200 text-red-700 px-2 py-1 rounded text-xs">
          {error}
        </div>
      )}

      {/* Existing checkpoints */}
      {loading ? (
        <p className="text-xs text-slate-400">Đang tải...</p>
      ) : items.length === 0 ? (
        <p className="text-xs text-slate-400 italic">Chưa có checkpoint nào cho năm {year}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-100 border-b border-slate-200">
              <tr className="text-slate-600">
                <th className="text-left px-2 py-1.5 font-semibold">Tháng</th>
                <th className="text-right px-2 py-1.5 font-semibold">Ngày cắt</th>
                <th className="text-right px-2 py-1.5 font-semibold">Actual cộng dồn</th>
                <th className="text-right px-2 py-1.5 font-semibold">Plan/ngày</th>
                <th className="text-right px-2 py-1.5 font-semibold">% Đạt</th>
                <th className="text-left px-2 py-1.5 font-semibold">Ghi chú</th>
                <th className="px-2 py-1.5" />
              </tr>
            </thead>
            <tbody>
              {items.map((c) => {
                const ach = c.achievement_pct ? Number(c.achievement_pct) : null;
                const achColor = ach == null ? "text-slate-400" : ach >= 100 ? "text-emerald-600" : ach >= 85 ? "text-amber-600" : "text-red-600";
                const value = currency === "oc"
                  ? (c.actual_value_oc != null ? Number(c.actual_value_oc) : 0)
                  : Number(c.actual_value);
                return (
                  <tr key={c.id} className="border-b border-slate-100 hover:bg-white">
                    <td className="px-2 py-1.5 text-slate-700 font-medium">T{c.month}</td>
                    <td className="px-2 py-1.5 text-right text-slate-700 tabular-nums">{c.cutoff_day}</td>
                    <td className="px-2 py-1.5 text-right text-slate-900 tabular-nums font-medium">{fmtMoney(value)}</td>
                    <td className="px-2 py-1.5 text-right text-slate-600 tabular-nums">
                      {c.plan_per_day ? fmtMoney(Number(c.plan_per_day)) : "—"}
                    </td>
                    <td className={`px-2 py-1.5 text-right tabular-nums font-semibold ${achColor}`}>
                      {ach != null ? ach.toFixed(1) + "%" : "—"}
                    </td>
                    <td className="px-2 py-1.5 text-slate-600 max-w-[200px] truncate" title={c.note ?? ""}>
                      {c.note ?? "—"}
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      <button
                        onClick={() => handleDelete(c.id)}
                        style={{ background: "transparent", color: "#9ca3af", height: "auto", width: "auto" }}
                        title="Xóa checkpoint"
                        className="px-1.5 py-0.5 rounded hover:text-red-500 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 size={11} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add row */}
      <div className="mt-3 pt-3 border-t border-slate-200">
        <div className="flex flex-wrap gap-2 items-end">
          <label className="flex flex-col gap-0.5 text-[10px] font-semibold text-slate-500">
            Tháng
            <input
              type="number"
              min={1}
              max={12}
              value={draft.month}
              onChange={(e) => setDraft({ ...draft, month: e.target.value })}
              className={`${inputCls} w-16 text-right`}
              placeholder="1-12"
            />
          </label>
          <label className="flex flex-col gap-0.5 text-[10px] font-semibold text-slate-500">
            Ngày cắt
            <div className="flex gap-1">
              <input
                type="number"
                min={1}
                max={31}
                value={draft.cutoff_day}
                onChange={(e) => setDraft({ ...draft, cutoff_day: e.target.value })}
                className={`${inputCls} w-16 text-right`}
                placeholder="9, 16…"
              />
              <div className="flex gap-0.5">
                {COMMON_CUTOFFS.map((d) => (
                  <button
                    key={d}
                    onClick={() => setDraft({ ...draft, cutoff_day: String(d) })}
                    style={{ background: "#fff", color: "#475569", height: "auto" }}
                    className="px-1.5 py-0.5 text-[10px] font-medium rounded border border-slate-200 hover:border-blue-300 hover:text-blue-600 transition-colors"
                    title={`Gắn ngày ${d}`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </label>
          <label className="flex flex-col gap-0.5 text-[10px] font-semibold text-slate-500">
            Actual cộng dồn
            <input
              type="number"
              min={0}
              value={draft.actual_value}
              onChange={(e) => setDraft({ ...draft, actual_value: e.target.value })}
              className={`${inputCls} w-32 text-right`}
              placeholder="0"
            />
          </label>
          <label className="flex flex-col gap-0.5 text-[10px] font-semibold text-slate-500">
            Plan/ngày
            <input
              type="number"
              min={0}
              value={draft.plan_per_day}
              onChange={(e) => setDraft({ ...draft, plan_per_day: e.target.value })}
              className={`${inputCls} w-28 text-right`}
              placeholder="—"
            />
          </label>
          <label className="flex flex-col gap-0.5 text-[10px] font-semibold text-slate-500 flex-1 min-w-[200px]">
            Ghi chú
            <input
              type="text"
              value={draft.note}
              onChange={(e) => setDraft({ ...draft, note: e.target.value })}
              className={inputCls}
              placeholder="Tuần này có ver mới..."
            />
          </label>
          <button
            onClick={handleAdd}
            disabled={saving}
            style={{ background: saving ? "#9ca3af" : "#2563eb", color: "#fff", height: "auto" }}
            className="flex items-center gap-1 px-3 py-1.5 rounded text-xs font-semibold hover:opacity-90 transition-colors"
          >
            <Plus size={12} />
            {saving ? "Đang lưu..." : "Thêm / Cập nhật"}
          </button>
        </div>
      </div>
    </div>
  );
}
