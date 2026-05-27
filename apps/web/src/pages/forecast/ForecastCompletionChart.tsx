import { BarChart, Bar, XAxis, YAxis, Tooltip, Cell, ResponsiveContainer } from "recharts";
import type { CategoryPoint } from "./forecastDashboard";
import { formatVND } from "../cashflow/utils";

function barColor(rate: number): string {
  if (rate >= 100) return "#22c55e";
  if (rate >= 80) return "#f59e0b";
  return "#ef4444";
}

type Props = {
  title: string;
  data: CategoryPoint[];
};

export function ForecastCompletionChart({ title, data }: Props) {
  const chartData = data
    .filter((d) => d.kh > 0)
    .sort((a, b) => b.rate - a.rate)
    .map((d) => ({
      name: d.name,
      rate: Math.round(d.rate * 100),
      kh: d.kh,
      tt: d.tt,
    }));

  const maxRate = Math.max(...chartData.map((d) => d.rate), 100);
  const height = Math.max(200, chartData.length * 32 + 40);

  if (chartData.length === 0) {
    return (
      <div className="chart-container">
        <h4 className="chart-title">{title}</h4>
        <div className="empty-state">Không có dữ liệu</div>
      </div>
    );
  }

  return (
    <div className="chart-container">
      <h4 className="chart-title">{title}</h4>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={chartData} layout="vertical" margin={{ left: 8, right: 40 }}>
          <XAxis
            type="number"
            domain={[0, maxRate]}
            tickFormatter={(v) => `${v}%`}
            tick={{ fontSize: 11 }}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={160}
            tick={{ fontSize: 11 }}
          />
          <Tooltip
            formatter={(_v, _n, props) => [
              `${props.payload.rate}% (TT: ${formatVND(props.payload.tt)} / KH: ${formatVND(props.payload.kh)})`,
              "Hoàn thành",
            ]}
          />
          <Bar dataKey="rate" name="% Hoàn thành" isAnimationActive={false}>
            {chartData.map((entry, i) => (
              <Cell key={i} fill={barColor(entry.rate)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
