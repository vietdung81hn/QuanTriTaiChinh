import { useEffect, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTenant } from "../../lib/TenantContext";
import type { AppForecastResponse, AppPortfolio } from "../../types/marketing";
import { fetchAppForecast, fetchApps } from "./api";
import { AppSelector } from "./components/AppSelector";
import { fmtMoney, type CurrencyMode } from "./components/currency";

const SCENARIOS = [
  { key: "safe",         label: "An toàn (×0.9)",    color: "#2563eb", mult: "×0.9" },
  { key: "base",         label: "Cơ sở (×1.0)",      color: "#059669", mult: "×1.0" },
  { key: "light_growth", label: "Tăng nhẹ (×1.1)",   color: "#f59e0b", mult: "×1.1" },
  { key: "aggressive",   label: "Tăng mạnh (×1.25)", color: "#7c3aed", mult: "×1.25" },
] as const;

type ScenarioKey = typeof SCENARIOS[number]["key"];

// Sensitivity tornado data (static — no API endpoint)
const TORNADO = [
  { factor: "Seasonality",    low: -18, high: 22 },
  { factor: "Ad Spend",       low: -14, high: 16 },
  { factor: "Competition",    low: -12, high: 8  },
  { factor: "Store Ranking",  low: -9,  high: 11 },
  { factor: "Market Growth",  low: -6,  high: 14 },
];

function monthLabel(year: number, month: number): string {
  return `T${month}/${String(year).slice(2)}`;
}

type ChartRow = {
  label: string;
  history?: number;
  base?: number;
  safe?: number;
  light_growth?: number;
  aggressive?: number;
  ci_low?: number;
  ci_high?: number;
};

type Props = { currency: CurrencyMode };

export function ForecastTab({ currency }: Props) {
  const tenantId = useTenant() || undefined;
  const [apps, setApps] = useState<AppPortfolio[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [periods, setPeriods] = useState(7);
  const [activeScenario, setActiveScenario] = useState<ScenarioKey>("base");
  const [data, setData] = useState<AppForecastResponse | null>(null);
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
    fetchAppForecast(selectedId, periods, currency, tenantId)
      .then(setData)
      .catch(() => setError("Không tính được dự báo. App có thể thiếu dữ liệu (cần ≥12 tháng)."))
      .finally(() => setLoading(false));
  }, [selectedId, periods, currency, tenantId]);

  const chartData: ChartRow[] = [
    ...(data?.history.slice(-24) ?? []).map((p): ChartRow => ({
      label: monthLabel(p.year, p.month),
      history: Number(p.value),
    })),
    ...(data?.forecast ?? []).map((p): ChartRow => ({
      label: monthLabel(p.year, p.month),
      base:         Number(data?.scenarios?.base?.find((b) => b.year === p.year && b.month === p.month)?.value ?? 0),
      safe:         Number(data?.scenarios?.safe?.find((b) => b.year === p.year && b.month === p.month)?.value ?? 0),
      light_growth: Number(data?.scenarios?.light_growth?.find((b) => b.year === p.year && b.month === p.month)?.value ?? 0),
      aggressive:   Number(data?.scenarios?.aggressive?.find((b) => b.year === p.year && b.month === p.month)?.value ?? 0),
      ci_low:  p.lower_80 ? Number(p.lower_80) : undefined,
      ci_high: p.upper_80 ? Number(p.upper_80) : undefined,
    })),
  ];

  const activeSc = SCENARIOS.find((s) => s.key === activeScenario)!;

  return (
    <div className="flex flex-col gap-5">
      {/* Filter bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex items-center gap-4 flex-wrap">
        <span className="text-sm font-medium text-gray-600">App:</span>
        {apps.length > 0 && <AppSelector apps={apps} value={selectedId} onChange={setSelectedId} />}
        <span className="text-sm font-medium text-gray-600">Dự báo:</span>
        <select
          value={periods}
          onChange={(e) => setPeriods(Number(e.target.value))}
          className="h-9 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
        >
          {[3, 6, 7, 9, 12].map((p) => <option key={p} value={p}>{p} tháng</option>)}
        </select>
        {loading && <span className="text-sm text-gray-400">Đang tính...</span>}
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}

      {data && (
        <>
          {/* Scenario radio buttons */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {SCENARIOS.map((s) => {
              const isActive = activeScenario === s.key;
              return (
                <button
                  key={s.key}
                  onClick={() => setActiveScenario(s.key)}
                  className={[
                    "min-h-[80px] px-4 py-3 rounded-xl border-2 transition-all flex flex-col justify-between",
                    isActive
                      ? "border-blue-500 bg-blue-50"
                      : "border-gray-200 bg-white hover:border-gray-300",
                  ].join(" ")}
                >
                  {/* Top: dot + multiplier */}
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: s.color }} />
                    <span className={`text-xl font-bold leading-none ${isActive ? "text-blue-700" : "text-gray-800"}`}>{s.mult}</span>
                  </div>
                  {/* Middle: scenario name */}
                  <p className={`text-xs font-medium text-center ${isActive ? "text-blue-600" : "text-gray-500"}`}>
                    {s.label.split(" (")[0]}
                  </p>
                  {/* Bottom: forecast value */}
                  {data.forecast.length > 0 && (() => {
                    const lastVal = data.forecast.reduce<number>((max, p) => {
                      const sc = data.scenarios?.[s.key];
                      const match = sc?.find((b) => b.year === p.year && b.month === p.month);
                      return match ? Math.max(max, Number(match.value)) : max;
                    }, 0);
                    return (
                      <p className={`text-sm font-semibold tabular-nums text-right ${isActive ? "text-blue-800" : "text-gray-600"}`}>
                        {fmtMoney(lastVal)}
                      </p>
                    );
                  })()}
                </button>
              );
            })}
          </div>

          {/* Forecast chart */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">
              Dự Báo Doanh Thu — {apps.find((a) => a.id === selectedId)?.code}
            </p>
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={chartData} margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={2} />
                <YAxis tickFormatter={fmtMoney} tick={{ fontSize: 11 }} width={52} />
                <Tooltip formatter={(v: number) => fmtMoney(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="ci_high" name="CI cao" stroke="none" fill="#d1fae5" fillOpacity={0.5} legendType="none" />
                <Area type="monotone" dataKey="ci_low"  name="CI thấp" stroke="none" fill="#fff" fillOpacity={1} legendType="none" />
                <Line type="monotone" dataKey="history" name="Lịch sử" stroke="#9ca3af" strokeWidth={2} dot={false} />
                {SCENARIOS.map((s) => (
                  <Line
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    name={s.label}
                    stroke={s.color}
                    strokeWidth={activeScenario === s.key ? 3 : 1.5}
                    strokeDasharray="5 3"
                    dot={false}
                    opacity={activeScenario === s.key ? 1 : 0.4}
                  />
                ))}
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Forecast detail table */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest px-5 py-4 border-b border-gray-100">Chi Tiết Dự Báo</p>
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase">Tháng</th>
                    {SCENARIOS.map((s) => (
                      <th
                        key={s.key}
                        className={`px-4 py-2.5 text-right text-xs font-semibold uppercase ${activeScenario === s.key ? "text-blue-600 bg-blue-50" : "text-gray-500"}`}
                      >
                        {s.mult}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.forecast.map((p, i) => {
                    const row = chartData.find((r) => r.label === monthLabel(p.year, p.month));
                    return (
                      <tr key={i} className="hover:bg-gray-50">
                        <td className="px-4 py-2 font-medium text-gray-700">{monthLabel(p.year, p.month)}</td>
                        {SCENARIOS.map((s) => (
                          <td
                            key={s.key}
                            className={`px-4 py-2 text-right tabular-nums ${activeScenario === s.key ? "font-semibold text-blue-700 bg-blue-50" : "text-gray-600"}`}
                          >
                            {fmtMoney(row?.[s.key] ?? 0)}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Tornado chart */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Phân Tích Độ Nhạy (Tornado)</p>
              <div className="flex flex-col gap-3">
                {TORNADO.map((t) => {
                  const maxAbs = Math.max(...TORNADO.map((x) => Math.max(Math.abs(x.low), Math.abs(x.high))));
                  const lowPct = Math.abs(t.low) / maxAbs * 50;
                  const highPct = t.high / maxAbs * 50;
                  return (
                    <div key={t.factor}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs text-gray-600 font-medium">{t.factor}</span>
                        <span className="text-[10px] text-gray-400">{t.low}% / +{t.high}%</span>
                      </div>
                      <div className="flex h-4 rounded overflow-hidden">
                        <div className="flex-1 flex justify-end bg-gray-100">
                          <div
                            className="h-full bg-red-400 rounded-l"
                            style={{ width: `${lowPct}%` }}
                          />
                        </div>
                        <div className="w-px bg-gray-400" />
                        <div className="flex-1 bg-gray-100">
                          <div
                            className="h-full bg-emerald-400 rounded-r"
                            style={{ width: `${highPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
