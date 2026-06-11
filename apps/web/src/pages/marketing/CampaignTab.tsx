import { useEffect, useState } from "react";
import { Database, Plus, X } from "lucide-react";
import { useTenant } from "../../lib/TenantContext";
import { useCan } from "../../lib/CurrentUserContext";
import type { AppPortfolio, Campaign } from "../../types/marketing";
import { createCampaign, fetchApps, fetchCampaigns, updateCampaign } from "./api";
import { fmtMoney, type CurrencyMode } from "./components/currency";

const STATUS_ORDER = ["active", "planned", "paused", "completed", "cancelled"] as const;

const STATUS_LABELS: Record<string, string> = {
  active:    "Đang chạy",
  planned:   "Đúng kế hoạch",
  paused:    "Cần theo dõi",
  completed: "Hoàn thành",
  cancelled: "Dừng / Xóa",
};

const STATUS_SHORT: Record<string, string> = {
  active:    "Đang chạy",
  planned:   "Kế hoạch",
  paused:    "Theo dõi",
  completed: "Hoàn thành",
  cancelled: "Dừng / Xóa",
};

const STATUS_CARD: Record<string, { label: string; text: string; border: string; bg: string }> = {
  active:    { label: "ĐANG CHẠY",      text: "text-blue-600",   border: "border-blue-200",  bg: "bg-blue-50"   },
  planned:   { label: "ĐÚNG KẾ HOẠCH", text: "text-green-600",  border: "border-green-200", bg: "bg-green-50"  },
  paused:    { label: "CẦN THEO DÕI",  text: "text-amber-600",  border: "border-amber-200", bg: "bg-amber-50"  },
  completed: { label: "HOÀN THÀNH",    text: "text-gray-800",   border: "border-gray-300",  bg: "bg-white"     },
  cancelled: { label: "DỪNG / XÓA",   text: "text-red-600",    border: "border-red-200",   bg: "bg-red-50"    },
};

const STATUS_BADGE_CLS: Record<string, string> = {
  active:    "bg-blue-100 text-blue-700",
  planned:   "bg-green-100 text-green-700",
  paused:    "bg-amber-100 text-amber-700",
  completed: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
};

const GANTT_COLORS = [
  "bg-blue-500", "bg-purple-500", "bg-green-500", "bg-orange-400",
  "bg-pink-500", "bg-teal-500", "bg-indigo-500", "bg-yellow-400",
];

const MONTHS_ABBR = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

// Stable color per app code
function appBadgeCls(code: string): string {
  const palette = [
    "bg-blue-100 text-blue-700",
    "bg-orange-100 text-orange-700",
    "bg-purple-100 text-purple-700",
    "bg-teal-100 text-teal-700",
    "bg-pink-100 text-pink-700",
    "bg-amber-100 text-amber-700",
    "bg-cyan-100 text-cyan-700",
  ];
  let h = 0;
  for (const c of code) h = (h * 31 + c.charCodeAt(0)) & 0xff;
  return palette[h % palette.length];
}

// "2026-01-15" → "Jan-26"
function fmtMonth(iso: string): string {
  const d = new Date(iso);
  return `${MONTHS_ABBR[d.getMonth()]}-${String(d.getFullYear()).slice(2)}`;
}

function ganttSpan(startDate: string, endDate: string | null): { colStart: number; span: number } {
  const start = new Date(startDate);
  const colStart = start.getMonth() + 1;
  if (!endDate) return { colStart, span: 1 };
  const end = new Date(endDate);
  const span = Math.max(1, (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth() + 1);
  return { colStart: Math.min(colStart, 12), span: Math.min(span, 13 - colStart) };
}

type Props = { currency: CurrencyMode };

export function CampaignTab({ currency }: Props) {
  const tenantId = useTenant() || undefined;
  const canEdit = useCan("marketing.edit");
  const [apps, setApps] = useState<AppPortfolio[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [appFilter, setAppFilter] = useState<string>("");
  const [showForm, setShowForm] = useState(false);

  useEffect(() => { fetchApps(tenantId).then(setApps).catch(() => {}); }, [tenantId]);

  useEffect(() => {
    setLoading(true);
    fetchCampaigns(undefined, statusFilter || undefined, currency, tenantId)
      .then(setCampaigns)
      .catch(() => setError("Không tải được chiến dịch"))
      .finally(() => setLoading(false));
  }, [statusFilter, currency, tenantId]);

  // Pick the right currency value for a campaign field; falls back to 0 if OC missing.
  function moneyOf(c: Campaign, base: "budget_plan" | "spend_actual" | "revenue_target"): number {
    if (currency === "oc") {
      const ocVal = c[`${base}_oc` as `${typeof base}_oc`];
      return ocVal == null ? 0 : Number(ocVal);
    }
    return Number(c[base]);
  }

  async function handleStatusChange(id: string, newStatus: string) {
    try {
      const updated = await updateCampaign(id, { status: newStatus }, tenantId);
      setCampaigns((prev) => prev.map((c) => (c.id === id ? updated : c)));
    } catch {
      setError("Cập nhật trạng thái thất bại");
    }
  }

  const statusCounts = campaigns.reduce<Record<string, number>>((acc, c) => {
    acc[c.status] = (acc[c.status] ?? 0) + 1;
    return acc;
  }, {});

  const uniqueAppCodes = [...new Set(campaigns.map((c) => c.app_code).filter(Boolean))] as string[];

  const displayed = appFilter
    ? campaigns.filter((c) => c.app_code === appFilter)
    : campaigns;

  return (
    <div className="flex flex-col gap-4">
      {/* ── Filter / action bar ── */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm px-4 py-3 flex items-center gap-3 flex-wrap">
        {canEdit && (
          <button
            onClick={() => setShowForm((v) => !v)}
            style={{ height: "auto", background: showForm ? "#4b5563" : "#2563eb" }}
            className="flex items-center gap-1.5 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors hover:opacity-90"
          >
            {showForm ? <X size={14} /> : <Plus size={14} />}
            {showForm ? "Đóng" : "Thêm Chiến Dịch"}
          </button>
        )}

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
        >
          <option value="">Lọc Trạng Thái: Tất Cả</option>
          {STATUS_ORDER.map((k) => (
            <option key={k} value={k}>Lọc Trạng Thái: {STATUS_LABELS[k]}</option>
          ))}
        </select>

        <select
          value={appFilter}
          onChange={(e) => setAppFilter(e.target.value)}
          className="h-9 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
        >
          <option value="">App: Tất Cả</option>
          {uniqueAppCodes.map((code) => (
            <option key={code} value={code}>{code}</option>
          ))}
        </select>

        <span className="ml-auto text-xs text-gray-400 flex items-center gap-1.5 whitespace-nowrap">
          <Database size={12} />
          Dữ liệu được lưu trữ riêng biệt PostgreSQL (marketing_campaigns)
        </span>
      </div>

      {/* ── Add form ── */}
      {showForm && (
        <AddCampaignForm
          apps={apps}
          tenantId={tenantId}
          onCreated={(c) => { setCampaigns((prev) => [c, ...prev]); setShowForm(false); }}
        />
      )}

      <div className="text-[11px] text-slate-500 -mt-1">
        Đang hiển thị bằng <strong>{currency === "vnd" ? "VND" : "Nguyên tệ"}</strong>.
        Đổi bằng control ở đầu trang. Mỗi chiến dịch có thể nhập song song giá trị VND và OC.
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}
      {loading && <div className="text-sm text-gray-400 text-center py-4">Đang tải...</div>}

      {/* ── Status KPI cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {STATUS_ORDER.map((key) => {
          const s = STATUS_CARD[key];
          const count = statusCounts[key] ?? 0;
          const active = statusFilter === key;
          return (
            <button
              key={key}
              onClick={() => setStatusFilter(active ? "" : key)}
              style={{ height: "auto", background: "transparent" }}
              className={`rounded-xl border-2 p-4 text-left transition-all shadow-sm ${s.bg} ${s.border} ${active ? "ring-2 ring-offset-1 ring-blue-400" : "hover:shadow-md"}`}
            >
              <p className={`text-[11px] font-bold tracking-widest uppercase mb-2 ${s.text}`}>{s.label}</p>
              <p className={`text-3xl font-bold ${s.text}`}>{count}</p>
            </button>
          );
        })}
      </div>

      {/* ── Gantt Timeline ── */}
      {displayed.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 overflow-x-auto">
          <p className="text-sm font-bold text-gray-700 mb-4 flex items-center gap-2">
            🚀 Gantt Timeline — Lịch Trình Thực Thi Chiến Dịch Hàng Năm
          </p>
          <div className="min-w-[640px]">
            <div className="grid mb-2" style={{ gridTemplateColumns: "180px repeat(12, 1fr)" }}>
              <div />
              {MONTHS_ABBR.map((m) => (
                <div key={m} className="text-center text-xs font-semibold text-gray-500">{m}</div>
              ))}
            </div>
            {displayed.slice(0, 12).map((c, i) => {
              const { colStart, span } = ganttSpan(c.start_date, c.end_date ?? null);
              const color = GANTT_COLORS[i % GANTT_COLORS.length];
              const budget = moneyOf(c, "budget_plan");
              return (
                <div key={c.id} className="grid items-center mb-2.5" style={{ gridTemplateColumns: "180px repeat(12, 1fr)" }}>
                  <p className="text-xs text-gray-600 truncate pr-3">
                    {c.name}
                    {budget > 0 && (
                      <span className="text-gray-400 ml-1 font-normal">
                        (MKT Budget: {fmtMoney(budget)})
                      </span>
                    )}
                  </p>
                  <div
                    className={`h-6 rounded ${color}`}
                    style={{ gridColumnStart: colStart + 1, gridColumnEnd: `span ${span}` }}
                    title={`${c.name}: ${c.start_date} → ${c.end_date ?? "…"}`}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Detail table ── */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-100 flex items-center gap-2">
          <span className="text-base text-gray-500">≔</span>
          <span className="text-sm font-bold text-gray-700">Chi Tiết Quản Lý Dữ Liệu Chiến Dịch</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                {[
                  "TÊN CHIẾN DỊCH","APP","BẮT ĐẦU","KẾT THÚC",
                  "NGÂN SÁCH","ĐÃ CHI","DOANH THU KH","DOANH THU THỰC","ROMI","TRẠNG THÁI",
                ].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-[11px] font-bold text-gray-500 uppercase tracking-wider whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {displayed.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-gray-400 text-sm">
                    Chưa có chiến dịch nào
                  </td>
                </tr>
              )}
              {displayed.map((c) => {
                const budget = moneyOf(c, "budget_plan");
                const spend = moneyOf(c, "spend_actual");
                const revTarget = moneyOf(c, "revenue_target");
                const romi = c.romi ? Number(c.romi) : null;
                const revActual = romi !== null ? romi * spend : null;
                const roColor = romi === null ? "#6b7280"
                  : romi >= 3 ? "#16a34a"
                  : romi >= 1.5 ? "#ea580c"
                  : "#dc2626";
                const revColor = revActual === null ? "#6b7280"
                  : revActual >= revTarget ? "#16a34a"
                  : "#ea580c";

                return (
                  <tr key={c.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-bold text-gray-800 whitespace-nowrap">{c.name}</td>
                    <td className="px-4 py-3">
                      {c.app_code ? (
                        <span className={`inline-block px-2 py-0.5 rounded text-xs font-bold ${appBadgeCls(c.app_code)}`}>
                          {c.app_code}
                        </span>
                      ) : "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{fmtMonth(c.start_date)}</td>
                    <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{c.end_date ? fmtMonth(c.end_date) : "--"}</td>
                    <td className="px-4 py-3 text-gray-700 font-medium whitespace-nowrap">{fmtMoney(budget)}</td>
                    <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{fmtMoney(spend)}</td>
                    <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{fmtMoney(revTarget)}</td>
                    <td className="px-4 py-3 font-medium whitespace-nowrap" style={{ color: revColor }}>
                      {revActual !== null ? fmtMoney(revActual) : "—"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {romi !== null ? (
                        <span className="font-bold" style={{ color: roColor }}>
                          {romi.toFixed(1)}x
                        </span>
                      ) : "—"}
                    </td>
                    <td className="px-4 py-3">
                      {canEdit ? (
                        <select
                          value={c.status}
                          onChange={(e) => handleStatusChange(c.id, e.target.value)}
                          className={`text-xs font-semibold rounded-full px-3 py-1 border-0 cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-300 ${STATUS_BADGE_CLS[c.status] ?? "bg-gray-100 text-gray-600"}`}
                        >
                          {STATUS_ORDER.map((k) => (
                            <option key={k} value={k}>{STATUS_SHORT[k]}</option>
                          ))}
                        </select>
                      ) : (
                        <span className={`inline-block text-xs font-semibold rounded-full px-3 py-1 ${STATUS_BADGE_CLS[c.status] ?? "bg-gray-100 text-gray-600"}`}>
                          {STATUS_SHORT[c.status] ?? c.status}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function AddCampaignForm({
  apps, tenantId, onCreated,
}: { apps: AppPortfolio[]; tenantId?: string; onCreated: (c: Campaign) => void }) {
  const [appId, setAppId] = useState(apps[0]?.id ?? "");
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [budgetPlan, setBudgetPlan] = useState("0");
  const [revenueTarget, setRevenueTarget] = useState("0");
  const [budgetPlanOc, setBudgetPlanOc] = useState("");
  const [revenueTargetOc, setRevenueTargetOc] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const inputCls = "w-full h-9 rounded-lg border border-gray-300 px-3 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !startDate || !appId) { setErr("Điền đủ tên, app và ngày bắt đầu"); return; }
    setSubmitting(true);
    setErr(null);
    try {
      const c = await createCampaign({
        app_id: appId, name,
        start_date: startDate,
        end_date: endDate || null,
        budget_plan: budgetPlan,
        spend_actual: "0",
        revenue_target: revenueTarget,
        budget_plan_oc: budgetPlanOc.trim() ? budgetPlanOc : null,
        spend_actual_oc: null,
        revenue_target_oc: revenueTargetOc.trim() ? revenueTargetOc : null,
        objective: null, status: "planned", notes: null,
      } as Parameters<typeof createCampaign>[0], tenantId);
      onCreated(c);
    } catch {
      setErr("Tạo chiến dịch thất bại");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-gray-50 rounded-xl border border-gray-200 p-5">
      <p className="text-sm font-bold text-gray-700 mb-4">Thêm Chiến Dịch Mới</p>
      {err && <div className="mb-3 bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-sm">{err}</div>}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
          App
          <select className={inputCls} value={appId} onChange={(e) => setAppId(e.target.value)}>
            {apps.map((a) => <option key={a.id} value={a.id}>{a.code}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
          Tên chiến dịch
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên..." />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
          Ngày bắt đầu
          <input type="date" className={inputCls} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
          Ngày kết thúc
          <input type="date" className={inputCls} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
          Ngân sách KH (VND)
          <input type="number" className={inputCls} value={budgetPlan} onChange={(e) => setBudgetPlan(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
          Mục tiêu DT (VND)
          <input type="number" className={inputCls} value={revenueTarget} onChange={(e) => setRevenueTarget(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-emerald-700">
          Ngân sách KH (Nguyên tệ)
          <input type="number" className={inputCls} value={budgetPlanOc} onChange={(e) => setBudgetPlanOc(e.target.value)} placeholder="Bỏ trống nếu không dùng" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-emerald-700">
          Mục tiêu DT (Nguyên tệ)
          <input type="number" className={inputCls} value={revenueTargetOc} onChange={(e) => setRevenueTargetOc(e.target.value)} placeholder="Bỏ trống nếu không dùng" />
        </label>
      </div>
      <div className="mt-4">
        <button
          type="submit"
          disabled={submitting}
          style={{ height: "auto", background: submitting ? "#9ca3af" : "#2563eb" }}
          className="text-white text-sm font-semibold px-5 py-2 rounded-lg transition-colors"
        >
          {submitting ? "Đang lưu..." : "Tạo Chiến Dịch"}
        </button>
      </div>
    </form>
  );
}
