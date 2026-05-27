import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts";
import type { FundBalance } from "../../../types/cashflow";
import { formatVND } from "../utils";

const COLORS = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#3b82f6", "#ec4899", "#14b8a6", "#f97316"];

type Props = { funds: FundBalance[] };

export function FundBalancePie({ funds }: Props) {
  const chartData = funds.map((f) => ({ name: f.fund_name, value: Number(f.balance) }));

  return (
    <div className="chart-container">
      <h4 className="chart-title">Cơ Cấu Số Dư Các Quỹ</h4>
      <div className="fund-pie-chart">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={chartData} dataKey="value" cx="42%" outerRadius="78%" isAnimationActive={false}>
              {chartData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip formatter={(v: number) => formatVND(v)} />
            <Legend layout="vertical" align="right" verticalAlign="middle" />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
