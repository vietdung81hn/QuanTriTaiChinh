import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import type { CashflowTopCounterparty } from "../../../types/cashflow";
import { formatVNDAbbrev, formatVND } from "../utils";

type Props = { title: string; data: CashflowTopCounterparty[]; variant: "customers" | "suppliers" };

export function CashflowTopChart({ title, data, variant }: Props) {
  if (!data.length) {
    return (
      <div className="chart-container">
        <h4 className="chart-title">{title}</h4>
        <div className="empty-state">Không có dữ liệu</div>
      </div>
    );
  }

  const color = variant === "customers" ? "#22c55e" : "#ef4444";
  const chartData = data.map((d) => ({
    name: d.account_object_name,
    value: Number(d.total_amount),
  }));

  return (
    <div className="chart-container">
      <h4 className="chart-title">{title}</h4>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={chartData} layout="vertical">
          <XAxis type="number" tickFormatter={formatVNDAbbrev} tick={{ fontSize: 11 }} />
          <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11 }} />
          <Tooltip formatter={(v: number) => formatVND(v)} />
          <Bar dataKey="value" name="Số tiền" fill={color} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
