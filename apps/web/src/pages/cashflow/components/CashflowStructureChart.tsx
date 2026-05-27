import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts";
import type { CashflowStructureSlice } from "../../../types/cashflow";
import { formatVND } from "../utils";

const INFLOW_COLORS = ["#16a34a", "#22c55e", "#4ade80", "#166534", "#86efac", "#bbf7d0"];
const OUTFLOW_COLORS = ["#dc2626", "#ef4444", "#f87171", "#991b1b", "#fca5a5", "#fee2e2"];

const PieIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
    <path d="M22 12A10 10 0 0 0 12 2v10z" />
  </svg>
);

type Props = { title: string; data: CashflowStructureSlice[]; variant: "inflow" | "outflow" };

export function CashflowStructureChart({ title, data, variant }: Props) {
  const COLORS = variant === "inflow" ? INFLOW_COLORS : OUTFLOW_COLORS;

  if (!data.length) {
    return (
      <div className="chart-container">
        <h4 className="chart-title"><PieIcon />{title}</h4>
        <div className="empty-state">Không có dữ liệu</div>
      </div>
    );
  }

  const chartData = data.map((d) => ({ name: d.category_name, value: Number(d.amount) }));

  return (
    <div className="chart-container">
      <h4 className="chart-title"><PieIcon />{title}</h4>
      <div className="chart-flex-fill">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={chartData} dataKey="value" innerRadius="38%" outerRadius="80%">
              {chartData.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(v: number) => formatVND(v)} />
            <Legend layout="vertical" align="right" verticalAlign="middle" wrapperStyle={{ maxHeight: '160px', overflowY: 'auto', fontSize: '11px' }} />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
