import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle } from "lucide-react";
import { useTenant } from "../../lib/TenantContext";
import { useRegisterChartData } from "../../lib/PageContext";
import type { PortfolioOverview, PortfolioPnlRollup } from "../../types/marketing";
import { fetchPortfolioOverview, fetchPortfolioPnl } from "./api";
import { fmtMoney, currencyLabel, type CurrencyMode } from "./components/currency";
import { PnlRollupTable } from "./components/PnlRollupTable";

const BCG_QUADRANT: Record<string, { label: string; col: string; row: string; badge: string }> = {
  star:          { label: "Ngôi Sao ⭐", col: "col-start-1", row: "row-start-1", badge: "bg-yellow-100 text-yellow-800 border border-yellow-300" },
  question_mark: { label: "Dấu Hỏi ?",  col: "col-start-2", row: "row-start-1", badge: "bg-blue-100 text-blue-800 border border-blue-300" },
  cash_cow:      { label: "Bò Sữa 🐄",  col: "col-start-1", row: "row-start-2", badge: "bg-emerald-100 text-emerald-800 border border-emerald-300" },
  dog:           { label: "Chó Mực 🐕", col: "col-start-2", row: "row-start-2", badge: "bg-gray-100 text-gray-600 border border-gray-300" },
};

const MIX_COLORS: Record<string, string> = {
  iap_pure:     "#059669",
  hybrid:       "#2563eb",
  old:          "#d97706",
  new:          "#7c3aed",
  discontinued: "#94a3b8",
};

const CAT_LABELS: Record<string, string> = {
  iap_pure:     "IAP Pure",
  hybrid:       "Hybrid",
  old:          "Old",
  new:          "New",
  discontinued: "Bỏ",
};

const CURRENT_YEAR = new Date().getFullYear();
const CURRENT_MONTH = new Date().getMonth() + 1;
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const YEARS = Array.from({ length: 4 }, (_, i) => CURRENT_YEAR - 1 + i);

type Props = {
  year: number;
  month: number;
  onYearChange: (y: number) => void;
  onMonthChange: (m: number) => void;
  refreshKey: number;
  currency: CurrencyMode;
};

export function PortfolioTab({ year, month, onYearChange, onMonthChange, refreshKey, currency }: Props) {
  const tenantId = useTenant() || undefined;
  const [data, setData] = useState<PortfolioOverview | null>(null);
  const [pnl, setPnl] = useState<PortfolioPnlRollup | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetchPortfolioOverview(year, month, currency, tenantId)
      .then(setData)
      .catch(() => setError("Không tải được dữ liệu portfolio"))
      .finally(() => setLoading(false));
    fetchPortfolioPnl(year, month, 15, currency, tenantId)
      .then(setPnl)
      .catch(() => setPnl(null));
  }, [year, month, currency, tenantId, refreshKey]);

  const topRevenue = Number(data?.top_apps?.[0]?.revenue) || 1;

  // Warning: any single app >15% of portfolio
  const dominantApp = data?.bcg_data.find((b) => Number(b.revenue_share_pct) > 15);

  // ── AI context: register rendered chart data so the AI assistant can analyse it ──
  const bcgChartData = useMemo(() => data ? {
    period: { year, month },
    stars:          data.bcg_data.filter(b => b.bcg_class === "star").map(b => ({ code: b.code, share_pct: Number(b.revenue_share_pct) })),
    question_marks: data.bcg_data.filter(b => b.bcg_class === "question_mark").map(b => ({ code: b.code, share_pct: Number(b.revenue_share_pct) })),
    cash_cows:      data.bcg_data.filter(b => b.bcg_class === "cash_cow").map(b => ({ code: b.code, share_pct: Number(b.revenue_share_pct) })),
    dogs:           data.bcg_data.filter(b => b.bcg_class === "dog").map(b => ({ code: b.code, share_pct: Number(b.revenue_share_pct) })),
  } : null, [data, year, month]);

  const kpiData = useMemo(() => data ? {
    period: { year, month },
    actual_revenue: Number(data.total_revenue_actual),
    plan_revenue: Number(data.total_revenue_plan),
    kpi_pct: Number(data.kpi_pct),
    apps_on_track: data.apps_on_track,
    apps_total: data.apps_total,
    mom_growth_pct: Number(data.mom_growth_pct),
    total_spend: Number(data.total_spend),
    portfolio_romi: Number(data.portfolio_romi),
    gross_profit: Number(data.total_gross_profit),
    net_profit: Number(data.total_net_profit),
  } : null, [data, year, month]);

  const topAppsData = useMemo(() => data ? {
    period: { year, month },
    apps: data.top_apps.slice(0, 10).map((a, i) => ({ rank: i + 1, code: a.code, revenue: Number(a.revenue) })),
  } : null, [data, year, month]);

  useRegisterChartData("bcg_matrix", bcgChartData, [bcgChartData]);
  useRegisterChartData("kpi_overview", kpiData, [kpiData]);
  useRegisterChartData("top_apps_revenue", topAppsData, [topAppsData]);

  return (
    <div className="flex flex-col gap-5">
      {/* Filter bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex items-center gap-4">
        <span className="text-sm font-medium text-gray-600">Kỳ báo cáo:</span>
        <select
          value={year}
          onChange={(e) => onYearChange(Number(e.target.value))}
          className="h-9 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
        >
          {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select
          value={month}
          onChange={(e) => onMonthChange(Number(e.target.value))}
          className="h-9 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
        >
          {MONTHS.map((m) => <option key={m} value={m}>Tháng {m}</option>)}
        </select>
        {loading && <span className="text-sm text-gray-400 ml-2">Đang tải...</span>}
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}

      {dominantApp && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 px-4 py-3 rounded-xl text-sm text-red-700">
          <AlertTriangle size={15} className="shrink-0" />
          <span>Cảnh báo tập trung: <strong>{dominantApp.code}</strong> chiếm {Number(dominantApp.revenue_share_pct).toFixed(1)}% danh mục — rủi ro phụ thuộc cao.</span>
        </div>
      )}

      {data && (
        <>
          {/* 8 KPI Scorecards (incl. P&L) */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4">
            <ScoreCard label="Doanh Thu Thực" value={fmtMoney(Number(data.total_revenue_actual))} sub={data.kpi_pct ? `${Number(data.kpi_pct).toFixed(1)}% vs KH` : undefined} />
            <ScoreCard label="KH Tháng" value={fmtMoney(Number(data.total_revenue_plan))} />
            <ScoreCard label="App Đạt KPI" value={`${data.apps_on_track}/${data.apps_total}`} sub={`${data.apps_total > 0 ? Math.round(data.apps_on_track / data.apps_total * 100) : 0}%`} />
            <ScoreCard label="Tăng trưởng MoM" value={data.mom_growth_pct != null ? `${Number(data.mom_growth_pct) > 0 ? "+" : ""}${Number(data.mom_growth_pct).toFixed(1)}%` : "—"} />
            <ScoreCard label="Chi Marketing" value={fmtMoney(Number(data.total_spend))} />
            <ScoreCard label="Portfolio ROMI" value={data.portfolio_romi != null ? `${Number(data.portfolio_romi).toFixed(2)}x` : "—"} />
            <ScoreCard label="Gross Profit" value={fmtMoney(Number(data.total_gross_profit))} valueClass={Number(data.total_gross_profit) >= 0 ? "text-emerald-600" : "text-red-600"} />
            <ScoreCard label="Net Profit" value={fmtMoney(Number(data.total_net_profit))} valueClass={Number(data.total_net_profit) >= 0 ? "text-emerald-600" : "text-red-600"} sub={`Apple ${fmtMoney(Number(data.total_apple_fee))} · Tax ${fmtMoney(Number(data.total_tax))} · VH ${fmtMoney(Number(data.total_cost_operate))}`} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* BCG Matrix — CSS quadrant grid */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">BCG Matrix</p>
              <div className="grid grid-cols-2 grid-rows-2 gap-2 h-72">
                {(["star","question_mark","cash_cow","dog"] as const).map((cls) => {
                  const q = BCG_QUADRANT[cls];
                  const apps = data.bcg_data.filter((b) => b.bcg_class === cls);
                  return (
                    <div
                      key={cls}
                      className={`${q.col} ${q.row} rounded-lg border-2 border-dashed border-gray-200 bg-gray-50 p-3 overflow-y-auto`}
                    >
                      <p className="text-[10px] font-bold text-gray-400 uppercase mb-2">{q.label}</p>
                      <div className="flex flex-wrap gap-1">
                        {apps.map((a) => (
                          <span key={a.app_id} className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${q.badge}`} title={`${a.name} — ${Number(a.revenue_share_pct).toFixed(1)}% thị phần`}>
                            {a.code}
                          </span>
                        ))}
                        {apps.length === 0 && <span className="text-[10px] text-gray-300">Không có</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between mt-2 text-[10px] text-gray-400 px-1">
                <span>← Tăng trưởng thấp</span>
                <span>Tăng trưởng cao →</span>
              </div>
            </div>

            {/* Top Apps — CSS progress bars */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Top Apps theo Doanh Thu</p>
              <div className="flex flex-col gap-2.5">
                {data.top_apps.slice(0, 10).map((a, i) => {
                  const pct = Math.round((Number(a.revenue) / Number(topRevenue)) * 100);
                  return (
                    <div key={a.app_id} className="flex items-center gap-3">
                      <span className="w-4 text-[10px] font-bold text-gray-400 text-right shrink-0">{i + 1}</span>
                      <span className="w-14 text-xs font-semibold text-gray-700 shrink-0">{a.code}</span>
                      <div className="flex-1 h-4 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-16 text-xs text-gray-500 text-right shrink-0">{fmtMoney(Number(a.revenue))}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Revenue Mix stacked area */}
          {data.revenue_mix_monthly.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Revenue Mix theo Danh Mục (12 tháng)</p>
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={data.revenue_mix_monthly.slice(-12).map((r) => ({ ...r, label: `T${r.month}/${String(r.year).slice(2)}` }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={fmtMoney} tick={{ fontSize: 11 }} width={52} />
                  <Tooltip formatter={(v: number) => fmtMoney(v)} />
                  <Legend wrapperStyle={{ fontSize: 12 }} formatter={(key) => CAT_LABELS[key] ?? key} />
                  {Object.entries(MIX_COLORS).map(([key, color]) => (
                    <Area key={key} type="monotone" dataKey={key} name={key} stackId="1" stroke={color} fill={color} fillOpacity={0.65} />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Sheet4-style P&L roll-up */}
          {pnl && pnl.rows.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <div className="flex items-baseline justify-between mb-4">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                  P&amp;L Portfolio ({pnl.periods} tháng đến T{pnl.anchor_month}/{pnl.anchor_year})
                </p>
                <p className="text-[10px] text-gray-400">
                  Đơn vị: {currencyLabel(currency)} · Old/New/Bỏ gộp vào Total, không tách IAP/Hybrid
                </p>
              </div>
              <PnlRollupTable rows={pnl.rows} />
            </div>
          )}

          {/* Portfolio breakdown by category */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {Object.entries(CAT_LABELS).map(([key, label]) => {
              // category counts come from top_apps which doesn't expose category; skip if no data
              const catRevenue = data.revenue_mix_monthly.length > 0
                ? data.revenue_mix_monthly[data.revenue_mix_monthly.length - 1]?.[key as keyof typeof data.revenue_mix_monthly[0]] ?? 0
                : 0;
              const isDiscontinued = key === "discontinued";
              return (
                <div key={key} className={`bg-white rounded-xl border shadow-sm p-4 ${isDiscontinued ? "border-slate-300 bg-slate-50/50" : "border-gray-200"}`}>
                  <p className={`text-xs font-medium uppercase tracking-wider ${isDiscontinued ? "text-slate-500" : "text-gray-400"}`}>{label}</p>
                  <p className={`text-xl font-bold mt-1 ${isDiscontinued ? "text-slate-500 line-through" : "text-gray-900"}`}>{fmtMoney(Number(catRevenue))}</p>
                  <p className="text-xs text-gray-400 mt-0.5">Tháng hiện tại</p>
                </div>
              );
            })}
          </div>
        </>
      )}

    </div>
  );
}

function ScoreCard({ label, value, sub, valueClass }: { label: string; value: string; sub?: string; valueClass?: string }) {
  return (
    <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
      <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${valueClass ?? "text-gray-900"}`}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
}
