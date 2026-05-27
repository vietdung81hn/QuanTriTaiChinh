import { useState } from "react";
import { ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from "recharts";
import type { MonthPoint } from "./forecastDashboard";
import { formatVNDAbbrev, formatVND } from "../cashflow/utils";

type ViewMode = "compare" | "actual" | "plan";

type Props = { data: MonthPoint[] };

export function ForecastComboChart({ data }: Props) {
  const [view, setView] = useState<ViewMode>("compare");

  const chartData = data.map((d) => ({
    month: `T${d.month}`,
    "Thu KH": d.inflowKh,
    "Chi KH": d.outflowKh,
    "Thu TT": d.inflowTt,
    "Chi TT": d.outflowTt,
    "Thuần KH": d.cumNetKh,
    "Thuần TT": d.cumNetTt,
  }));

  const btnStyle = (active: boolean): React.CSSProperties => ({
    padding: "3px 10px",
    fontSize: 11,
    border: "1px solid #e2e8f0",
    borderRadius: 4,
    cursor: "pointer",
    background: active ? "#1e40af" : "#fff",
    color: active ? "#fff" : "#475569",
    fontWeight: active ? 600 : 400,
  });

  return (
    <div className="chart-container" style={{ marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
        <h4 className="chart-title" style={{ margin: 0 }}>Tổng Hợp Dòng Tiền (12 Tháng)</h4>
        <div style={{ display: "flex", gap: 4 }}>
          <button style={btnStyle(view === "compare")} onClick={() => setView("compare")}>So sánh TT & KH</button>
          <button style={btnStyle(view === "actual")} onClick={() => setView("actual")}>Chỉ Thực tế</button>
          <button style={btnStyle(view === "plan")} onClick={() => setView("plan")}>Chỉ Kế hoạch</button>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={320}>
        <ComposedChart data={chartData}>
          <XAxis dataKey="month" tick={{ fontSize: 11 }} />
          <YAxis tickFormatter={(v) => formatVNDAbbrev(v)} width={72} tick={{ fontSize: 11 }} />
          <Tooltip formatter={(v: number) => formatVND(v)} />
          <Legend />
          <Bar dataKey="Thu KH" fill="#86efac" hide={view === "actual"} />
          <Bar dataKey="Chi KH" fill="#fca5a5" hide={view === "actual"} />
          <Bar dataKey="Thu TT" fill="#16a34a" hide={view === "plan"} />
          <Bar dataKey="Chi TT" fill="#dc2626" hide={view === "plan"} />
          <Line
            dataKey="Thuần KH"
            stroke="#2563eb"
            strokeWidth={2}
            strokeDasharray="5 5"
            dot={{ r: 3 }}
            hide={view === "actual"}
          />
          <Line
            dataKey="Thuần TT"
            stroke="#93c5fd"
            strokeWidth={2}
            dot={{ r: 3 }}
            hide={view === "plan"}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
