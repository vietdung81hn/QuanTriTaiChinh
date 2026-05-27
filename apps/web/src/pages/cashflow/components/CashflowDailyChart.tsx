import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from "recharts";
import type { CashflowByDayPoint } from "../../../types/cashflow";
import { formatVNDAbbrev } from "../utils";

type Props = { data: CashflowByDayPoint[]; loading?: boolean };

const BarIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </svg>
);

export function CashflowDailyChart({ data, loading }: Props) {
  if (loading) {
    return (
      <div className="chart-container">
        <h4 className="chart-title"><BarIcon />Tổng Dòng Thu & Tổng Dòng Chi Theo Ngày</h4>
        <div className="skeleton-block" style={{ height: 240 }} />
      </div>
    );
  }

  const multiMonth = new Set(data.map((d) => d.date.slice(0, 7))).size > 1;
  const chartData = data.map((d) => ({
    label: multiMonth
      ? `${d.date.slice(8)}/${d.date.slice(5, 7)}`
      : `Ngày ${parseInt(d.date.slice(8), 10)}`,
    inflow: Number(d.inflow),
    outflow: Number(d.outflow),
  }));

  const minWidth = Math.max(600, chartData.length * 52);

  return (
    <div className="chart-container">
      <h4 className="chart-title"><BarIcon />Tổng Dòng Thu & Tổng Dòng Chi Theo Ngày</h4>
      <div style={{ overflowX: "auto" }}>
        <div style={{ minWidth }}>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={chartData}>
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={formatVNDAbbrev} width={70} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatVNDAbbrev(v)} />
              <Legend />
              <Bar dataKey="inflow" name="Thu" fill="#22c55e" />
              <Bar dataKey="outflow" name="Chi" fill="#ef4444" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
