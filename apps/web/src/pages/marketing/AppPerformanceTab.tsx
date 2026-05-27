import { useEffect, useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { useTenant } from "../../lib/TenantContext";
import type { AppAnalytics, AppPortfolio, KpiCheckpoint } from "../../types/marketing";
import { fetchAppAnalytics, fetchApps, fetchCheckpoints } from "./api";
import { AppSelector } from "./components/AppSelector";
import { KpiStatusBadge } from "./components/KpiStatusBadge";
import { fmtMoney, type CurrencyMode } from "./components/currency";

const MONTH_LABELS = ["T1","T2","T3","T4","T5","T6","T7","T8","T9","T10","T11","T12"];
const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 4 }, (_, i) => CURRENT_YEAR - 1 + i);

type Props = { currency: CurrencyMode };

export function AppPerformanceTab({ currency }: Props) {
  const tenantId = useTenant() || undefined;
  const [apps, setApps] = useState<AppPortfolio[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [year, setYear] = useState(CURRENT_YEAR);
  const [data, setData] = useState<AppAnalytics | null>(null);
  const [checkpoints, setCheckpoints] = useState<KpiCheckpoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchApps(tenantId).then((list) => {
      setApps(list);
      if (list.length > 0) setSelectedId(list[0].id);
    }).catch(() => {});
  }, [tenantId]);

  useEffect(() => {
    if (!selectedId) return;
    setLoading(true);
    setError(null);
    fetchAppAnalytics(selectedId, year, currency, tenantId)
      .then(setData)
      .catch(() => setError("Không tải được dữ liệu app"))
      .finally(() => setLoading(false));
    fetchCheckpoints(selectedId, year, tenantId)
      .then(setCheckpoints)
      .catch(() => setCheckpoints([]));
  }, [selectedId, year, currency, tenantId]);

  const chartData = data?.monthly.map((r) => ({
    label: MONTH_LABELS[r.month - 1] ?? String(r.month),
    plan: Number(r.revenue_plan),
    actual: Number(r.revenue_actual),
    spend: Number(r.spend_actual),
    kpi_pct: r.kpi_pct ? Number(r.kpi_pct) : undefined,
  })) ?? [];

  const totalActual = data?.monthly.reduce((s, r) => s + Number(r.revenue_actual), 0) ?? 0;
  const totalPlan = data?.monthly.reduce((s, r) => s + Number(r.revenue_plan), 0) ?? 0;
  const totalSpend = data?.monthly.reduce((s, r) => s + Number(r.spend_actual), 0) ?? 0;
  const totalAppleFee = data?.monthly.reduce((s, r) => s + Number(r.apple_fee_amount ?? 0), 0) ?? 0;
  const totalTax = data?.monthly.reduce((s, r) => s + Number(r.tax_amount ?? 0), 0) ?? 0;
  const totalCostOp = data?.monthly.reduce((s, r) => s + Number(r.cost_operate ?? 0), 0) ?? 0;
  const totalGp = data?.monthly.reduce((s, r) => s + Number(r.gross_profit ?? 0), 0) ?? 0;
  const totalNp = data?.monthly.reduce((s, r) => s + Number(r.net_profit ?? 0), 0) ?? 0;
  const avgRomi = totalSpend > 0 ? totalActual / totalSpend : null;
  const ytdKpi = totalPlan > 0 ? (totalActual / totalPlan * 100) : null;
  const lastMonth = data?.monthly[data.monthly.length - 1];

  return (
    <div className="flex flex-col gap-5">
      {/* Filter bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex items-center gap-4 flex-wrap">
        <span className="text-sm font-medium text-gray-600">App:</span>
        {apps.length > 0 && <AppSelector apps={apps} value={selectedId} onChange={setSelectedId} />}
        <span className="text-sm font-medium text-gray-600">Năm:</span>
        <select
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className="h-9 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
        >
          {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        {loading && <span className="text-sm text-gray-400">Đang tải...</span>}
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}

      {data && (
        <>
          {/* 10 mini-scorecards (KPI + P&L) */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <MiniCard label="DT Thực YTD" value={fmtMoney(totalActual)} />
            <MiniCard label="KH YTD" value={fmtMoney(totalPlan)} />
            <MiniCard label="% Đạt YTD" value={ytdKpi ? ytdKpi.toFixed(1) + "%" : "—"} />
            <MiniCard label="Chi MKT YTD" value={fmtMoney(totalSpend)} />
            <MiniCard label="ROMI TB" value={avgRomi ? avgRomi.toFixed(2) + "x" : "—"} />
            <MiniCard label="Gross Profit YTD" value={fmtMoney(totalGp)} valueClass={totalGp >= 0 ? "text-emerald-600" : "text-red-600"} />
            <MiniCard label="Net Profit YTD" value={fmtMoney(totalNp)} valueClass={totalNp >= 0 ? "text-emerald-600" : "text-red-600"} />
            <MiniCard label="Apple Fee YTD" value={fmtMoney(totalAppleFee)} />
            <MiniCard label="Tax YTD" value={fmtMoney(totalTax)} />
            <MiniCard label="Chi VH YTD" value={fmtMoney(totalCostOp)} />
          </div>

          {/* Plan vs Actual chart */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Kế Hoạch vs Thực Tế — {data.code}</p>
            <ResponsiveContainer width="100%" height={220}>
              <ComposedChart data={chartData} margin={{ top: 4, right: 36, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" tickFormatter={fmtMoney} tick={{ fontSize: 11 }} width={48} />
                <YAxis yAxisId="right" orientation="right" tickFormatter={(v) => v + "%"} tick={{ fontSize: 11 }} width={40} />
                <Tooltip formatter={(v: number, name: string) => name === "% Đạt" ? [v.toFixed(1) + "%", name] : [fmtMoney(v), name]} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar yAxisId="left" dataKey="plan" name="Kế hoạch" fill="#e5e7eb" radius={[2, 2, 0, 0]} />
                <Bar yAxisId="left" dataKey="actual" name="Thực tế" fill="#059669" radius={[2, 2, 0, 0]} />
                {chartData[0]?.kpi_pct !== undefined && (
                  <Line yAxisId="right" type="monotone" dataKey="kpi_pct" name="% Đạt" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* Dark trend panel */}
          <div className="bg-gray-900 text-white p-5 rounded-xl">
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Xu Hướng 3 Tháng Gần Nhất vs 3 Tháng Trước</h4>
            <div className="grid grid-cols-3 gap-6">
              <TrendBlock label="Doanh Thu" value={data.trend_revenue_pct} />
              <TrendBlock label="Chi Marketing" value={data.trend_spend_pct} />
              <TrendBlock label="ROMI" value={data.trend_romi_pct} />
            </div>
          </div>

          {/* Bi-weekly checkpoints (recent) */}
          {checkpoints.length > 0 && (() => {
            const latestMonth = Math.max(...checkpoints.map((c) => c.month));
            const recent = checkpoints
              .filter((c) => c.month === latestMonth)
              .sort((a, b) => a.cutoff_day - b.cutoff_day);
            return (
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">
                  Checkpoint giữa tháng — Tháng {latestMonth}/{year}
                </p>
                <div className="flex flex-wrap gap-3">
                  {recent.map((c) => {
                    const ach = c.achievement_pct ? Number(c.achievement_pct) : null;
                    const achColor = ach == null
                      ? "text-slate-500"
                      : ach >= 100 ? "text-emerald-600"
                      : ach >= 85 ? "text-amber-600"
                      : "text-red-600";
                    const value = currency === "oc" && c.actual_value_oc != null
                      ? Number(c.actual_value_oc)
                      : Number(c.actual_value);
                    return (
                      <div key={c.id} className="border border-gray-200 rounded-lg p-3 min-w-[200px]">
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                          1 – {c.cutoff_day}
                        </p>
                        <p className="text-lg font-bold text-gray-800 mt-0.5">{fmtMoney(value)}</p>
                        <p className={`text-sm font-semibold mt-0.5 ${achColor}`}>
                          {ach != null ? ach.toFixed(1) + "%" : "—"}{" "}
                          <span className="text-xs text-gray-400">đạt KPI</span>
                        </p>
                        {c.note && (
                          <p className="text-xs text-gray-500 mt-1 line-clamp-2" title={c.note}>{c.note}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Monthly detail table */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-x-auto">
            <table className="w-full text-sm min-w-[1200px]">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  {["Tháng","DT KH","DT Thực","Chênh lệch","% Đạt","Chi MKT","Apple Fee","Tax","Chi VH","GP","NP","ROMI","Trạng thái"].map((h) => (
                    <th key={h} className="px-3 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.monthly.map((r) => {
                  const delta = Number(r.revenue_actual) - Number(r.revenue_plan);
                  const isZero = Number(r.revenue_actual) === 0;
                  const np = Number(r.net_profit ?? 0);
                  const gp = Number(r.gross_profit ?? 0);
                  return (
                    <tr key={r.id} className={`hover:bg-gray-50 ${isZero ? "bg-red-50" : ""}`}>
                      <td className="px-3 py-2.5 font-medium text-gray-700">T{r.month}/{r.year}</td>
                      <td className="px-3 py-2.5 text-gray-600">{fmtMoney(Number(r.revenue_plan))}</td>
                      <td className="px-3 py-2.5 text-gray-900 font-medium">{fmtMoney(Number(r.revenue_actual))}</td>
                      <td className={`px-3 py-2.5 font-medium ${delta >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                        {delta >= 0 ? "+" : ""}{fmtMoney(delta)}
                      </td>
                      <td className="px-3 py-2.5">{r.kpi_pct ? Number(r.kpi_pct).toFixed(1) + "%" : "—"}</td>
                      <td className="px-3 py-2.5 text-gray-600">{fmtMoney(Number(r.spend_actual))}</td>
                      <td className="px-3 py-2.5 text-rose-600">{r.apple_fee_amount != null ? fmtMoney(Number(r.apple_fee_amount)) : "—"}</td>
                      <td className="px-3 py-2.5 text-rose-600">{r.tax_amount != null ? fmtMoney(Number(r.tax_amount)) : "—"}</td>
                      <td className="px-3 py-2.5 text-orange-600">{fmtMoney(Number(r.cost_operate ?? 0))}</td>
                      <td className={`px-3 py-2.5 font-medium ${gp >= 0 ? "text-emerald-600" : "text-red-600"}`}>{fmtMoney(gp)}</td>
                      <td className={`px-3 py-2.5 font-semibold ${np >= 0 ? "text-emerald-700" : "text-red-700"}`}>{fmtMoney(np)}</td>
                      <td className="px-3 py-2.5">{r.romi ? Number(r.romi).toFixed(2) + "x" : "—"}</td>
                      <td className="px-3 py-2.5"><KpiStatusBadge status={r.kpi_status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function MiniCard({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="bg-white p-3 rounded-xl border border-gray-200 shadow-sm">
      <p className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">{label}</p>
      <p className={`text-lg font-bold mt-0.5 ${valueClass ?? "text-gray-900"}`}>{value}</p>
    </div>
  );
}

function TrendBlock({ label, value }: { label: string; value: string | null | undefined }) {
  const num = value != null ? Number(value) : null;
  const isPos = num !== null && num > 0;
  const isNeg = num !== null && num < 0;
  return (
    <div>
      <p className="text-xs text-gray-400 mb-1">{label}</p>
      <div className="flex items-center gap-1.5">
        {isPos && <TrendingUp size={16} className="text-emerald-400" />}
        {isNeg && <TrendingDown size={16} className="text-red-400" />}
        {num === null && <Minus size={16} className="text-gray-500" />}
        <span className={`text-2xl font-bold ${isPos ? "text-emerald-400" : isNeg ? "text-red-400" : "text-gray-400"}`}>
          {num === null ? "—" : (isPos ? "+" : "") + num.toFixed(1) + "%"}
        </span>
      </div>
    </div>
  );
}
