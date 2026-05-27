import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts";
import type { DebtByCustomer } from "../../types/debt";
import { formatVND } from "../cashflow/utils";

const RECEIVABLE_COLORS = ["#3b82f6","#22c55e","#f59e0b","#8b5cf6","#06b6d4","#ec4899","#ef4444","#f97316","#84cc16","#14b8a6"];
const PAYABLE_COLORS    = ["#6366f1","#f59e0b","#10b981","#ef4444","#8b5cf6","#3b82f6","#ec4899","#06b6d4","#f97316","#22c55e"];

type Props = {
  title: string;
  subtitle?: string;
  data: DebtByCustomer[] | undefined;
  loading: boolean;
  variant: "receivable" | "payable";
};

export function DebtStructureChart({ title, subtitle, data, loading, variant }: Props) {
  const COLORS = variant === "receivable" ? RECEIVABLE_COLORS : PAYABLE_COLORS;

  const chartData = (data ?? [])
    .filter(d => Number(d.closing_balance) > 0)
    .sort((a, b) => Number(b.closing_balance) - Number(a.closing_balance))
    .slice(0, 10)
    .map(d => ({ name: d.account_object_name, value: Number(d.closing_balance) }));

  return (
    <div className="chart-container" style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ textAlign: "center", marginBottom: 4 }}>
        <h4 className="chart-title" style={{ justifyContent: "center" }}>{title}</h4>
        {subtitle && (
          <p style={{ fontSize: 11, color: "#f59e0b", margin: "0 0 12px" }}>&#9651; {subtitle}</p>
        )}
      </div>
      {loading ? (
        <div className="empty-state">Đang tải...</div>
      ) : !chartData.length ? (
        <div className="empty-state">Không có dữ liệu</div>
      ) : (
        <div className="chart-flex-fill" style={{ minHeight: 280 }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={chartData} dataKey="value" innerRadius="38%" outerRadius="80%" isAnimationActive={false}>
                {chartData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v: number) => formatVND(v)} />
              <Legend layout="vertical" align="right" verticalAlign="middle"
                wrapperStyle={{ maxHeight: 200, overflowY: "auto", fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
