import { useState } from "react";
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts";
import type { CategoryPoint } from "./forecastDashboard";
import { formatVND, formatVNDAbbrev } from "../cashflow/utils";

const INFLOW_COLORS = ["#16a34a", "#22c55e", "#4ade80", "#166534", "#86efac", "#bbf7d0"];
const OUTFLOW_COLORS = ["#dc2626", "#ef4444", "#f87171", "#991b1b", "#fca5a5", "#fee2e2"];

type Props = {
  title: string;
  data: CategoryPoint[];
  colorSet: "inflow" | "outflow";
};

export function ForecastDonutChart({ title, data, colorSet }: Props) {
  const [mode, setMode] = useState<"kh" | "tt">("kh");
  const COLORS = colorSet === "inflow" ? INFLOW_COLORS : OUTFLOW_COLORS;

  const chartData = data
    .map((d) => ({ name: d.name, value: mode === "kh" ? d.kh : d.tt }))
    .filter((d) => d.value > 0);

  const total = chartData.reduce((s, d) => s + d.value, 0);

  const toggleStyle = (active: boolean): React.CSSProperties => ({
    padding: "2px 8px",
    fontSize: 11,
    border: "1px solid #e2e8f0",
    borderRadius: 4,
    cursor: "pointer",
    background: active ? "#1e40af" : "#fff",
    color: active ? "#fff" : "#475569",
    fontWeight: active ? 600 : 400,
  });

  return (
    <div className="chart-container">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
        <h4 className="chart-title" style={{ margin: 0 }}>{title}</h4>
        <div style={{ display: "flex", gap: 4 }}>
          <button style={toggleStyle(mode === "kh")} onClick={() => setMode("kh")}>Kế hoạch</button>
          <button style={toggleStyle(mode === "tt")} onClick={() => setMode("tt")}>Thực tế</button>
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="empty-state">Không có dữ liệu</div>
      ) : (
        <div style={{ position: "relative" }}>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={chartData} dataKey="value" innerRadius="38%" outerRadius="72%" labelLine={false}>
                {chartData.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(v: number) => formatVND(v)} />
              <Legend
                layout="vertical"
                align="right"
                verticalAlign="middle"
                wrapperStyle={{ maxHeight: 160, overflowY: "auto", fontSize: 11 }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div style={{
            position: "absolute",
            top: "50%",
            left: "35%",
            transform: "translate(-50%, -50%)",
            textAlign: "center",
            pointerEvents: "none",
          }}>
            <div style={{ fontSize: 10, color: "#94a3b8", textTransform: "uppercase" }}>Tổng</div>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#1e293b" }}>{formatVNDAbbrev(total)}</div>
          </div>
        </div>
      )}
    </div>
  );
}
