import { AreaChart, Area, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from "recharts";
import type { FundHistoryPoint } from "../../../types/cashflow";
import { formatVNDAbbrev } from "../utils";

type Props = { data: FundHistoryPoint[] };

export function FundHistoryChart({ data }: Props) {
  const chartData = data.map((d) => ({
    date: d.date.slice(5),
    inflow: Number(d.inflow),
    outflow: Number(d.outflow),
  }));

  return (
    <div className="chart-container">
      <h4>Lịch sử giao dịch</h4>
      <ResponsiveContainer width="100%" height={240}>
        <AreaChart data={chartData}>
          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
          <YAxis tickFormatter={formatVNDAbbrev} width={70} tick={{ fontSize: 11 }} />
          <Tooltip formatter={(v: number) => formatVNDAbbrev(v)} />
          <Legend />
          <Area dataKey="inflow" name="Vào" stroke="#22c55e" fill="#dcfce7" />
          <Area dataKey="outflow" name="Ra" stroke="#ef4444" fill="#fee2e2" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
