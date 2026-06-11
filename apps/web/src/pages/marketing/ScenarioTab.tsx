import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Copy, Edit, Layers, Plus, Save, Scale, Trash2, X } from "lucide-react";
import { useTenant } from "../../lib/TenantContext";
import { useCan } from "../../lib/CurrentUserContext";
import type {
  AppPortfolio,
  MarketingScenario,
  ScenarioComparison,
  ScenarioLine,
  ScenarioLineUpsertPayload,
  ScenarioSyncMode,
  ScenarioType,
} from "../../types/marketing";
import {
  activateScenario,
  bulkUpsertScenarioLines,
  cloneScenario,
  compareScenarios,
  createScenario,
  deleteScenario,
  fetchApps,
  fetchScenarioLines,
  fetchScenarios,
  updateScenario,
} from "./api";
import { fmtMoney, type CurrencyMode } from "./components/currency";

const TYPE_LABELS: Record<ScenarioType, string> = {
  safe: "An toàn",
  light_growth: "Tăng nhẹ",
  aggressive: "Tăng mạnh",
  custom: "Tùy chỉnh",
};

const TYPE_COLORS: Record<ScenarioType, string> = {
  safe: "bg-blue-100 text-blue-700",
  light_growth: "bg-amber-100 text-amber-700",
  aggressive: "bg-purple-100 text-purple-700",
  custom: "bg-slate-100 text-slate-700",
};

const SYNC_LABELS: Record<ScenarioSyncMode, string> = {
  none: "Chỉ đánh dấu Active (không ghi đè)",
  revenue_plan: "Ghi đè Doanh thu Kế hoạch",
  revenue_and_spend_plan: "Ghi đè cả Doanh thu KH và Chi MKT KH",
};

type Props = { currency: CurrencyMode };
type View = "list" | "lines" | "compare";

const CURRENT_YEAR = new Date().getFullYear();

function monthsInPeriod(start: string, end: string): { year: number; month: number }[] {
  const s = new Date(start);
  const e = new Date(end);
  const result: { year: number; month: number }[] = [];
  const y0 = s.getUTCFullYear(); const m0 = s.getUTCMonth(); // 0-indexed
  const y1 = e.getUTCFullYear(); const m1 = e.getUTCMonth();
  let y = y0, m = m0;
  while (y < y1 || (y === y1 && m <= m1)) {
    result.push({ year: y, month: m + 1 });
    m += 1;
    if (m > 11) { m = 0; y += 1; }
    if (result.length > 36) break;  // safety
  }
  return result;
}

function fmtYm(y: number, m: number): string {
  return `T${m}/${String(y).slice(2)}`;
}

export function ScenarioTab({ currency }: Props) {
  const tenantId = useTenant() || undefined;
  const canEdit = useCan("marketing.edit");
  const [view, setView] = useState<View>("list");
  const [scenarios, setScenarios] = useState<MarketingScenario[]>([]);
  const [apps, setApps] = useState<AppPortfolio[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingScenario, setEditingScenario] = useState<MarketingScenario | null>(null);
  const [selectedForCompare, setSelectedForCompare] = useState<Set<string>>(new Set());
  const [editingLines, setEditingLines] = useState<MarketingScenario | null>(null);
  const [activateTarget, setActivateTarget] = useState<MarketingScenario | null>(null);
  const [cloneTarget, setCloneTarget] = useState<MarketingScenario | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function reload() {
    setLoading(true);
    setError(null);
    try {
      const [scs, appList] = await Promise.all([
        fetchScenarios(tenantId),
        fetchApps(tenantId),
      ]);
      setScenarios(scs);
      setApps(appList);
    } catch {
      setError("Không tải được kịch bản");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { reload(); /* eslint-disable-next-line */ }, [tenantId]);

  async function handleDelete(s: MarketingScenario) {
    if (!window.confirm(`Xóa kịch bản "${s.name}"? Mọi line liên kết cũng bị xóa.`)) return;
    try {
      await deleteScenario(s.id, tenantId);
      setScenarios((prev) => prev.filter((p) => p.id !== s.id));
      showToast("Đã xóa kịch bản");
    } catch {
      setError("Xóa thất bại");
    }
  }

  function toggleCompare(id: string) {
    setSelectedForCompare((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size >= 4) return prev;
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-5">
      {toast && (
        <div className="fixed top-6 right-6 z-50 bg-emerald-600 text-white px-4 py-2.5 rounded-lg shadow-lg text-sm font-medium">
          ✓ {toast}
        </div>
      )}

      {/* Sub-toggle */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setView("list")}
          style={view === "list"
            ? { background: "#2563eb", color: "#fff", height: "auto" }
            : { background: "#fff", color: "#374151", border: "1px solid #d1d5db", height: "auto" }}
          className="px-4 py-2 text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5"
        >
          <Layers size={14} /> Danh Sách Kịch Bản
        </button>
        <button
          onClick={() => setView("compare")}
          disabled={selectedForCompare.size < 2}
          style={view === "compare"
            ? { background: "#2563eb", color: "#fff", height: "auto" }
            : { background: "#fff", color: "#374151", border: "1px solid #d1d5db", height: "auto" }}
          className="px-4 py-2 text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50"
        >
          <Scale size={14} /> So Sánh ({selectedForCompare.size})
        </button>
        {view === "lines" && editingLines && (
          <span className="text-sm text-slate-500 ml-2">
            Đang chỉnh sửa: <strong>{editingLines.name}</strong>
            <button
              onClick={() => { setEditingLines(null); setView("list"); }}
              className="ml-2 text-xs text-blue-600 hover:underline"
              style={{ background: "transparent" }}
            >
              ← Quay lại danh sách
            </button>
          </span>
        )}
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}

      {/* LIST VIEW */}
      {view === "list" && (
        <>
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm px-4 py-3 flex items-center gap-3 flex-wrap">
            {canEdit && (
              <button
                onClick={() => { setEditingScenario(null); setShowForm(true); }}
                style={{ background: "#2563eb", color: "#fff", height: "auto" }}
                className="flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-lg hover:opacity-90"
              >
                <Plus size={14} /> Tạo Kịch Bản
              </button>
            )}
            <span className="text-xs text-gray-500">
              Tích vào ô vuông để chọn 2–4 kịch bản và so sánh.
            </span>
          </div>

          {showForm && (
            <ScenarioForm
              initial={editingScenario}
              onCancel={() => { setShowForm(false); setEditingScenario(null); }}
              onSaved={(s) => {
                setShowForm(false);
                setEditingScenario(null);
                setScenarios((prev) => {
                  const idx = prev.findIndex((p) => p.id === s.id);
                  if (idx >= 0) {
                    const next = [...prev];
                    next[idx] = s;
                    return next;
                  }
                  return [s, ...prev];
                });
                showToast(editingScenario ? "Đã cập nhật" : "Đã tạo kịch bản");
              }}
              tenantId={tenantId}
            />
          )}

          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  {["", "Tên kịch bản", "Loại", "Version", "Kỳ áp dụng", "Active", "Thao tác"].map((h, i) => (
                    <th key={i} className="px-3 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading && (
                  <tr><td colSpan={7} className="px-4 py-6 text-center text-sm text-gray-400">Đang tải...</td></tr>
                )}
                {!loading && scenarios.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-gray-400">Chưa có kịch bản nào</td></tr>
                )}
                {scenarios.map((s) => (
                  <tr key={s.id} className={`hover:bg-gray-50 ${s.is_active ? "bg-emerald-50/40" : ""}`}>
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        checked={selectedForCompare.has(s.id)}
                        onChange={() => toggleCompare(s.id)}
                        className="w-4 h-4 rounded"
                      />
                    </td>
                    <td className="px-3 py-3 font-semibold text-gray-800">
                      {s.name}
                      {s.is_active && <span className="ml-2 inline-flex items-center text-emerald-600 text-xs font-medium gap-1"><CheckCircle2 size={11} />Đang áp dụng</span>}
                    </td>
                    <td className="px-3 py-3">
                      <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${TYPE_COLORS[s.type]}`}>
                        {TYPE_LABELS[s.type]}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-gray-600">v{s.version}</td>
                    <td className="px-3 py-3 text-gray-600 text-xs">{s.period_start} → {s.period_end}</td>
                    <td className="px-3 py-3">
                      <input
                        type="radio"
                        name="active-scenario"
                        checked={s.is_active}
                        onChange={() => setActivateTarget(s)}
                        disabled={!canEdit}
                        className="w-4 h-4"
                      />
                    </td>
                    <td className="px-3 py-3">
                      {canEdit ? (
                        <div className="flex gap-1">
                          <ActionBtn icon={<Edit size={12} />} label="Chỉnh sửa Lines" onClick={() => { setEditingLines(s); setView("lines"); }} />
                          <ActionBtn icon={<Edit size={12} />} label="Sửa metadata" onClick={() => { setEditingScenario(s); setShowForm(true); }} />
                          <ActionBtn icon={<Copy size={12} />} label="Clone" onClick={() => setCloneTarget(s)} />
                          <ActionBtn icon={<Trash2 size={12} />} label="Xóa" onClick={() => handleDelete(s)} variant="danger" />
                        </div>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* LINES EDITOR */}
      {view === "lines" && editingLines && (
        <LineEditor
          scenario={editingLines}
          apps={apps}
          tenantId={tenantId}
          currency={currency}
          onSaved={() => showToast("Đã lưu lines")}
        />
      )}

      {/* COMPARE */}
      {view === "compare" && selectedForCompare.size >= 2 && (
        <CompareView ids={[...selectedForCompare]} tenantId={tenantId} />
      )}

      {/* Activate dialog */}
      {activateTarget && (
        <ActivateDialog
          scenario={activateTarget}
          tenantId={tenantId}
          onClose={() => setActivateTarget(null)}
          onActivated={async (result) => {
            setActivateTarget(null);
            showToast(`Đã áp dụng. Ghi đè ${result.applied_count} dòng${result.inserted_count > 0 ? `, thêm mới ${result.inserted_count} dòng` : ""}.`);
            await reload();
          }}
        />
      )}

      {/* Clone dialog */}
      {cloneTarget && (
        <CloneDialog
          source={cloneTarget}
          tenantId={tenantId}
          onClose={() => setCloneTarget(null)}
          onCloned={(s) => {
            setCloneTarget(null);
            setScenarios((prev) => [s, ...prev]);
            showToast(`Đã clone "${s.name}"`);
          }}
        />
      )}
    </div>
  );
}

function ActionBtn({ icon, label, onClick, variant }: { icon: React.ReactNode; label: string; onClick: () => void; variant?: "danger" }) {
  const cls = variant === "danger"
    ? "border-red-200 text-red-600 hover:bg-red-50"
    : "border-gray-200 text-gray-600 hover:bg-gray-50";
  return (
    <button
      onClick={onClick}
      title={label}
      style={{ background: "#fff", height: "auto" }}
      className={`flex items-center gap-1 px-2 py-1 rounded border text-[11px] transition-colors ${cls}`}
    >
      {icon}
      <span className="hidden lg:inline">{label}</span>
    </button>
  );
}

// ── Scenario create/edit form ───────────────────────────────────────────────

function ScenarioForm({
  initial,
  onCancel,
  onSaved,
  tenantId,
}: {
  initial: MarketingScenario | null;
  onCancel: () => void;
  onSaved: (s: MarketingScenario) => void;
  tenantId?: string;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [type, setType] = useState<ScenarioType>(initial?.type ?? "custom");
  const [periodStart, setPeriodStart] = useState(initial?.period_start ?? `${CURRENT_YEAR}-01-01`);
  const [periodEnd, setPeriodEnd] = useState(initial?.period_end ?? `${CURRENT_YEAR}-12-31`);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setErr("Tên không được để trống"); return; }
    setSaving(true);
    setErr(null);
    try {
      const body = { name: name.trim(), type, period_start: periodStart, period_end: periodEnd };
      const s = initial
        ? await updateScenario(initial.id, body, tenantId)
        : await createScenario(body, tenantId);
      onSaved(s);
    } catch {
      setErr("Lưu thất bại. Có thể tên trùng với kịch bản khác.");
    } finally {
      setSaving(false);
    }
  }

  const inputCls = "w-full h-9 rounded-lg border border-gray-300 px-3 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500";

  return (
    <form onSubmit={handleSubmit} className="bg-gray-50 rounded-xl border border-gray-200 p-5">
      <div className="flex items-baseline justify-between mb-4">
        <p className="text-sm font-bold text-gray-700">{initial ? "Sửa kịch bản" : "Tạo kịch bản mới"}</p>
        <button type="button" onClick={onCancel} style={{ background: "transparent", color: "#6b7280", height: "auto" }} className="hover:text-gray-800">
          <X size={16} />
        </button>
      </div>
      {err && <div className="mb-3 bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-sm">{err}</div>}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600 md:col-span-2">
          Tên
          <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="Ví dụ: Q2 Safe 2026" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
          Loại
          <select value={type} onChange={(e) => setType(e.target.value as ScenarioType)} className={inputCls}>
            <option value="safe">An toàn (×0.9)</option>
            <option value="light_growth">Tăng nhẹ (×1.1)</option>
            <option value="aggressive">Tăng mạnh (×1.25)</option>
            <option value="custom">Tùy chỉnh</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
          Từ ngày
          <input type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} className={inputCls} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
          Đến ngày
          <input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} className={inputCls} />
        </label>
      </div>
      <div className="mt-4 flex gap-2">
        <button
          type="submit"
          disabled={saving}
          style={{ background: saving ? "#9ca3af" : "#2563eb", color: "#fff", height: "auto" }}
          className="text-sm font-semibold px-5 py-2 rounded-lg"
        >
          {saving ? "Đang lưu..." : initial ? "Cập nhật" : "Tạo"}
        </button>
      </div>
    </form>
  );
}

// ── Lines editor ────────────────────────────────────────────────────────────

function LineEditor({
  scenario,
  apps,
  tenantId,
  onSaved,
  currency,
}: {
  scenario: MarketingScenario;
  apps: AppPortfolio[];
  tenantId?: string;
  onSaved: () => void;
  currency: CurrencyMode;
}) {
  const months = useMemo(() => monthsInPeriod(scenario.period_start, scenario.period_end), [scenario.period_start, scenario.period_end]);
  // Key: "appId-year-month" → {rev, spend}
  const [grid, setGrid] = useState<Record<string, { rev: string; spend: string }>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    setLoading(true);
    fetchScenarioLines(scenario.id, tenantId)
      .then((lines) => {
        const g: Record<string, { rev: string; spend: string }> = {};
        for (const ln of lines) {
          const k = `${ln.app_id}-${ln.year}-${ln.month}`;
          g[k] = { rev: String(Number(ln.revenue_projected)), spend: String(Number(ln.spend_projected)) };
        }
        setGrid(g);
      })
      .catch(() => setError("Không tải được lines"))
      .finally(() => setLoading(false));
  }, [scenario.id, tenantId]);

  const visibleApps = useMemo(() => {
    if (!filter) return apps;
    const f = filter.toLowerCase();
    return apps.filter((a) => a.code.toLowerCase().includes(f) || a.name.toLowerCase().includes(f));
  }, [apps, filter]);

  function set(appId: string, y: number, m: number, field: "rev" | "spend", value: string) {
    const k = `${appId}-${y}-${m}`;
    setGrid((prev) => ({ ...prev, [k]: { ...prev[k] ?? { rev: "0", spend: "0" }, [field]: value || "0" } }));
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const payload: ScenarioLineUpsertPayload[] = [];
      for (const a of apps) {
        for (const { year, month } of months) {
          const k = `${a.id}-${year}-${month}`;
          const cell = grid[k];
          if (!cell) continue;
          const rev = Number(cell.rev) || 0;
          const spend = Number(cell.spend) || 0;
          if (rev === 0 && spend === 0) continue;
          payload.push({
            app_id: a.id,
            year, month,
            revenue_projected: String(rev),
            spend_projected: String(spend),
          });
        }
      }
      await bulkUpsertScenarioLines(scenario.id, payload, tenantId);
      onSaved();
    } catch {
      setError("Lưu lines thất bại");
    } finally {
      setSaving(false);
    }
  }

  const colTotals = useMemo(() => {
    const t: Record<string, { rev: number; spend: number }> = {};
    for (const { year, month } of months) {
      t[`${year}-${month}`] = { rev: 0, spend: 0 };
    }
    for (const a of apps) {
      for (const { year, month } of months) {
        const k = `${a.id}-${year}-${month}`;
        const cell = grid[k];
        if (cell) {
          t[`${year}-${month}`].rev += Number(cell.rev) || 0;
          t[`${year}-${month}`].spend += Number(cell.spend) || 0;
        }
      }
    }
    return t;
  }, [grid, apps, months]);

  const inputCls = "w-full h-7 rounded border border-gray-200 px-1.5 text-[11px] text-right focus:outline-none focus:ring-1 focus:ring-blue-400 bg-white";

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3 flex-wrap">
        <p className="text-sm font-bold text-gray-700">Lines của "{scenario.name}"</p>
        <span className="text-xs text-slate-400">
          {months.length} tháng × {apps.length} app. Mỗi ô có 2 input: Doanh Thu (xanh) / Chi MKT (vàng). Đơn vị: {currency === "vnd" ? "VND" : "Nguyên tệ"}
        </span>
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Lọc app..."
          className="h-8 px-2 text-xs border border-gray-300 rounded ml-auto w-40"
        />
        <button
          onClick={handleSave}
          disabled={saving}
          style={{ background: saving ? "#9ca3af" : "#2563eb", color: "#fff", height: "auto" }}
          className="flex items-center gap-1.5 text-sm font-semibold px-4 py-1.5 rounded-lg"
        >
          <Save size={13} />
          {saving ? "Đang lưu..." : "Lưu tất cả"}
        </button>
      </div>

      {error && <div className="m-3 bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded text-sm">{error}</div>}
      {loading && <div className="p-4 text-sm text-gray-400">Đang tải lines...</div>}

      <div className="overflow-auto max-h-[640px]">
        <table className="text-xs border-collapse">
          <thead className="bg-slate-100 sticky top-0 z-10">
            <tr>
              <th className="sticky left-0 z-20 bg-slate-100 text-left px-3 py-2 font-bold text-slate-600 min-w-[140px] border-r border-slate-200">App</th>
              {months.map(({ year, month }) => (
                <th key={`${year}-${month}`} className="px-2 py-2 text-center font-bold text-slate-600 min-w-[120px] border-r border-slate-200">
                  {fmtYm(year, month)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleApps.map((a) => (
              <tr key={a.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                <td className="sticky left-0 bg-white px-3 py-1 font-semibold text-slate-700 border-r border-slate-200">
                  <div className="text-[11px]">{a.code}</div>
                  <div className="text-[9px] text-slate-400 truncate max-w-[120px]">{a.name}</div>
                </td>
                {months.map(({ year, month }) => {
                  const k = `${a.id}-${year}-${month}`;
                  const cell = grid[k] ?? { rev: "0", spend: "0" };
                  return (
                    <td key={k} className="border-r border-slate-100 p-0.5">
                      <input
                        type="number"
                        value={cell.rev}
                        onChange={(e) => set(a.id, year, month, "rev", e.target.value)}
                        className={`${inputCls} text-emerald-700 mb-0.5`}
                        placeholder="Doanh Thu"
                        min={0}
                      />
                      <input
                        type="number"
                        value={cell.spend}
                        onChange={(e) => set(a.id, year, month, "spend", e.target.value)}
                        className={`${inputCls} text-amber-700`}
                        placeholder="Chi MKT"
                        min={0}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-slate-100 sticky bottom-0 z-10 border-t-2 border-slate-300">
            <tr className="font-bold text-slate-800">
              <td className="sticky left-0 z-20 bg-slate-100 px-3 py-2 border-r border-slate-200">TỔNG</td>
              {months.map(({ year, month }) => {
                const t = colTotals[`${year}-${month}`] ?? { rev: 0, spend: 0 };
                return (
                  <td key={`tot-${year}-${month}`} className="px-2 py-2 text-right border-r border-slate-200 tabular-nums">
                    <div className="text-emerald-700">{fmtMoney(t.rev)}</div>
                    <div className="text-amber-700 text-[10px]">{fmtMoney(t.spend)}</div>
                  </td>
                );
              })}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

// ── Compare view ────────────────────────────────────────────────────────────

function CompareView({ ids, tenantId }: { ids: string[]; tenantId?: string }) {
  const [data, setData] = useState<ScenarioComparison | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    compareScenarios(ids, tenantId)
      .then(setData)
      .catch(() => setError("Không tải được so sánh"))
      .finally(() => setLoading(false));
  }, [ids.join(","), tenantId]);

  if (loading) return <div className="text-sm text-gray-400">Đang tải...</div>;
  if (error) return <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>;
  if (!data || data.scenarios.length === 0) return <div className="text-sm text-gray-400">Không có dữ liệu</div>;

  // Compute scenario totals
  const totals: Record<string, { rev: number; spend: number }> = {};
  for (const s of data.scenarios) totals[s.id] = { rev: 0, spend: 0 };
  for (const row of data.rows) {
    for (const c of row.cells) {
      totals[c.scenario_id].rev += Number(c.revenue_projected);
      totals[c.scenario_id].spend += Number(c.spend_projected);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100">
        <p className="text-sm font-bold text-gray-700">So sánh {data.scenarios.length} kịch bản</p>
        <p className="text-xs text-slate-400 mt-0.5">Mỗi cột scenario có 2 dòng: Doanh Thu (xanh) / Chi MKT (vàng)</p>
      </div>
      <div className="overflow-x-auto">
        <table className="text-xs w-full border-collapse">
          <thead className="bg-slate-100 border-b border-slate-200">
            <tr>
              <th className="px-3 py-2.5 text-left font-bold text-slate-600 min-w-[100px]">Tháng</th>
              {data.scenarios.map((s) => (
                <th key={s.id} className="px-3 py-2.5 text-right font-bold text-slate-600 min-w-[140px]">
                  {s.name}
                  <div className="text-[10px] font-normal text-slate-400">{TYPE_LABELS[s.type]}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row) => (
              <tr key={`${row.year}-${row.month}`} className="border-b border-slate-100 hover:bg-slate-50/50">
                <td className="px-3 py-2 text-slate-700 font-medium">{fmtYm(row.year, row.month)}</td>
                {data.scenarios.map((s) => {
                  const cell = row.cells.find((c) => c.scenario_id === s.id);
                  const rev = cell ? Number(cell.revenue_projected) : 0;
                  const spend = cell ? Number(cell.spend_projected) : 0;
                  return (
                    <td key={s.id} className="px-3 py-2 text-right tabular-nums">
                      <div className="text-emerald-700 font-medium">{fmtMoney(rev)}</div>
                      <div className="text-amber-700 text-[10px]">{fmtMoney(spend)}</div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-slate-100 border-t-2 border-slate-300">
            <tr className="font-bold text-slate-800">
              <td className="px-3 py-2.5">TỔNG KỲ</td>
              {data.scenarios.map((s) => (
                <td key={s.id} className="px-3 py-2.5 text-right tabular-nums">
                  <div className="text-emerald-700">{fmtMoney(totals[s.id].rev)}</div>
                  <div className="text-amber-700 text-[10px]">{fmtMoney(totals[s.id].spend)}</div>
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

// ── Activate dialog ─────────────────────────────────────────────────────────

function ActivateDialog({
  scenario,
  tenantId,
  onClose,
  onActivated,
}: {
  scenario: MarketingScenario;
  tenantId?: string;
  onClose: () => void;
  onActivated: (result: { applied_count: number; inserted_count: number }) => void;
}) {
  const [mode, setMode] = useState<ScenarioSyncMode>("revenue_plan");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function handleConfirm() {
    setSaving(true);
    setErr(null);
    try {
      const result = await activateScenario(scenario.id, mode, tenantId);
      onActivated(result);
    } catch {
      setErr("Áp dụng thất bại");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6">
        <div className="flex items-baseline justify-between mb-4">
          <h3 className="text-lg font-bold text-gray-800">Áp dụng kịch bản "{scenario.name}"</h3>
          <button onClick={onClose} style={{ background: "transparent", color: "#6b7280", height: "auto" }}><X size={16} /></button>
        </div>
        <p className="text-sm text-gray-600 mb-4">Chọn cách đồng bộ scenario vào dữ liệu performance:</p>
        <div className="space-y-2 mb-5">
          {(["revenue_plan", "revenue_and_spend_plan", "none"] as ScenarioSyncMode[]).map((m) => (
            <label key={m} className={`flex items-start gap-2 p-3 rounded-lg border cursor-pointer ${mode === m ? "border-blue-400 bg-blue-50" : "border-gray-200 hover:bg-gray-50"}`}>
              <input
                type="radio"
                checked={mode === m}
                onChange={() => setMode(m)}
                className="mt-0.5"
              />
              <div className="flex-1">
                <div className="text-sm font-medium text-gray-800">{SYNC_LABELS[m]}</div>
                {m === "revenue_plan" && <div className="text-xs text-gray-500 mt-0.5">Khuyến nghị: chỉ ghi đè doanh thu kế hoạch, giữ nguyên chi MKT KH hiện tại.</div>}
                {m === "revenue_and_spend_plan" && <div className="text-xs text-amber-700 mt-0.5">Cẩn trọng: cả 2 trường KH bị ghi đè cho mọi (app, tháng) trong scenario.</div>}
                {m === "none" && <div className="text-xs text-gray-500 mt-0.5">Chỉ flag active, không động đến app_monthly_performance.</div>}
              </div>
            </label>
          ))}
        </div>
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
            disabled={saving}
            style={{ background: saving ? "#9ca3af" : "#2563eb", color: "#fff", height: "auto" }}
            className="px-4 py-2 text-sm font-semibold rounded-lg"
          >
            {saving ? "Đang áp dụng..." : "Áp dụng"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Clone dialog ────────────────────────────────────────────────────────────

function CloneDialog({
  source,
  tenantId,
  onClose,
  onCloned,
}: {
  source: MarketingScenario;
  tenantId?: string;
  onClose: () => void;
  onCloned: (s: MarketingScenario) => void;
}) {
  const [name, setName] = useState(`${source.name} (copy)`);
  const [periodStart, setPeriodStart] = useState(source.period_start);
  const [periodEnd, setPeriodEnd] = useState(source.period_end);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function handleConfirm() {
    if (!name.trim()) { setErr("Tên không được để trống"); return; }
    setSaving(true);
    setErr(null);
    try {
      const s = await cloneScenario(source.id, { new_name: name.trim(), period_start: periodStart, period_end: periodEnd }, tenantId);
      onCloned(s);
    } catch {
      setErr("Clone thất bại (tên có thể đã tồn tại)");
    } finally {
      setSaving(false);
    }
  }

  const inputCls = "w-full h-9 rounded-lg border border-gray-300 px-3 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
        <div className="flex items-baseline justify-between mb-4">
          <h3 className="text-lg font-bold text-gray-800">Clone "{source.name}"</h3>
          <button onClick={onClose} style={{ background: "transparent", color: "#6b7280", height: "auto" }}><X size={16} /></button>
        </div>
        <p className="text-sm text-gray-600 mb-4">Tạo bản sao với cùng các lines, ở phiên bản v{source.version + 1}.</p>
        <div className="space-y-3 mb-4">
          <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
            Tên kịch bản mới
            <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
              Từ ngày
              <input type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} className={inputCls} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
              Đến ngày
              <input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} className={inputCls} />
            </label>
          </div>
        </div>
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
            disabled={saving}
            style={{ background: saving ? "#9ca3af" : "#2563eb", color: "#fff", height: "auto" }}
            className="px-4 py-2 text-sm font-semibold rounded-lg flex items-center gap-1.5"
          >
            <Copy size={13} />
            {saving ? "Đang clone..." : "Clone"}
          </button>
        </div>
      </div>
    </div>
  );
}
