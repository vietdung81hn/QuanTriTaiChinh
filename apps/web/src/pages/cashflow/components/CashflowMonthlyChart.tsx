import {
  ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import type { CashflowByMonthPoint } from "../../../types/cashflow";
import { formatVNDAbbrev } from "../utils";

type Props = { data: CashflowByMonthPoint[] };

export function CashflowMonthlyChart({ data }: Props) {
  const chartData = data.map((d) => ({
    month: `T${d.month}`,
    inflow: Number(d.inflow),
    outflow: Number(d.outflow),
    net: Number(d.net_cashflow),
  }));

  return (
    <div className="chart-container chart-monthly-fill">
      <h4 className="chart-title">Dòng Thu, Dòng Chi & Dòng Tiền Thuần Theo Tháng</h4>
      <div className="chart-flex-fill">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={chartData}>
          <XAxis dataKey="month" tick={{ fontSize: 11 }} />
          <YAxis tickFormatter={formatVNDAbbrev} width={70} tick={{ fontSize: 11 }} />
          <Tooltip formatter={(v: number) => formatVNDAbbrev(v)} />
          <Legend />
          <Bar dataKey="inflow" name="Thu" fill="#22c55e" />
          <Bar dataKey="outflow" name="Chi" fill="#ef4444" />
          <Line
            dataKey="net"
            name="Thuần"
            stroke="#2563eb"
            strokeWidth={2}
            dot={{ r: 4, fill: "#fff", stroke: "#2563eb", strokeWidth: 2 }}
            activeDot={{ r: 5 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
      </div>
    </div>
  );
}
