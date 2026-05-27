import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from "recharts";
import type { MonthPoint } from "./forecastDashboard";
import { formatVNDAbbrev, formatVND } from "../cashflow/utils";

type Props = {
  title: string;
  data: MonthPoint[];
  mode: "inflow" | "outflow";
};

export function ForecastMonthlyBarChart({ title, data, mode }: Props) {
  const isInflow = mode === "inflow";
  const khColor = isInflow ? "#86efac" : "#fca5a5";
  const ttColor = isInflow ? "#16a34a" : "#dc2626";

  const chartData = data.map((d) => ({
    month: `T${d.month}`,
    KH: isInflow ? d.inflowKh : d.outflowKh,
    TT: isInflow ? d.inflowTt : d.outflowTt,
  }));

  return (
    <div className="chart-container">
      <h4 className="chart-title">{title}</h4>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={chartData} barGap={2}>
          <XAxis dataKey="month" tick={{ fontSize: 11 }} />
          <YAxis tickFormatter={(v) => formatVNDAbbrev(v)} width={70} tick={{ fontSize: 11 }} />
          <Tooltip formatter={(v: number) => formatVND(v)} />
          <Legend />
          <Bar dataKey="KH" name="Kế hoạch" fill={khColor} />
          <Bar dataKey="TT" name="Thực tế" fill={ttColor} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
