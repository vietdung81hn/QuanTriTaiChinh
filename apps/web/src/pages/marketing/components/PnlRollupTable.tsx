import type { PortfolioPnlRow } from "../../../types/marketing";
import { fmtMoney } from "./currency";

type Props = {
  rows: PortfolioPnlRow[];
};

type RowDef = {
  key: keyof PortfolioPnlRow;
  label: string;
  cls?: string;
  bold?: boolean;
  group?: "revenue" | "cost" | "deduction" | "profit";
};

const ROW_DEFS: RowDef[] = [
  { key: "revenue_iap",    label: "Revenue (IAP)",        group: "revenue" },
  { key: "revenue_hybrid", label: "Revenue (Hybrid)",     group: "revenue" },
  { key: "revenue_total",  label: "Revenue Total",        group: "revenue", bold: true },
  { key: "cost_iap",       label: "Cost MKT (IAP)",       group: "cost" },
  { key: "cost_hybrid",    label: "Cost MKT (Hybrid)",    group: "cost" },
  { key: "cost_total",     label: "Cost MKT Total",       group: "cost", bold: true },
  { key: "gross_profit",   label: "Gross Profit",         group: "profit", bold: true },
  { key: "apple_fee",      label: "Apple Fee",            group: "deduction" },
  { key: "tax_amount",     label: "Tax",                  group: "deduction" },
  { key: "cost_operate",   label: "Cost Operate",         group: "deduction" },
  { key: "net_profit",     label: "Net Profit",           group: "profit", bold: true },
];

const GROUP_BG: Record<NonNullable<RowDef["group"]>, string> = {
  revenue:   "bg-emerald-50/40",
  cost:      "bg-amber-50/40",
  deduction: "bg-rose-50/40",
  profit:    "bg-violet-50/40",
};

function fmtLabel(y: number, m: number): string {
  return `T${m}/${String(y).slice(2)}`;
}

export function PnlRollupTable({ rows }: Props) {
  if (rows.length === 0) {
    return (
      <div className="p-6 text-center text-sm text-gray-400">
        Chưa có đủ dữ liệu để dựng bảng P&amp;L tổng hợp.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="bg-slate-100 border-b border-slate-200">
            <th className="sticky left-0 z-10 bg-slate-100 text-left px-3 py-2.5 font-bold text-slate-600 uppercase tracking-wider min-w-[180px]">
              Chỉ tiêu
            </th>
            {rows.map((r) => (
              <th
                key={`${r.year}-${r.month}`}
                className="px-3 py-2.5 text-right font-bold text-slate-600 whitespace-nowrap"
              >
                {fmtLabel(r.year, r.month)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROW_DEFS.map((rd) => {
            const bg = rd.group ? GROUP_BG[rd.group] : "";
            return (
              <tr key={rd.key} className={`border-b border-slate-100 ${bg}`}>
                <td className={`sticky left-0 z-10 px-3 py-2 ${bg || "bg-white"} ${rd.bold ? "font-bold text-slate-800" : "text-slate-600"}`}>
                  {rd.label}
                </td>
                {rows.map((r) => {
                  const raw = r[rd.key];
                  const v = typeof raw === "number" ? raw : Number(raw);
                  const isProfit = rd.key === "gross_profit" || rd.key === "net_profit";
                  const isNeg = isProfit && v < 0;
                  const color = isProfit
                    ? (v >= 0 ? "text-emerald-700" : "text-red-700")
                    : "text-slate-700";
                  return (
                    <td
                      key={`${r.year}-${r.month}-${rd.key}`}
                      className={`px-3 py-2 text-right tabular-nums ${color} ${rd.bold ? "font-bold" : "font-normal"} ${isNeg ? "bg-red-50/60" : ""}`}
                    >
                      {fmtMoney(v)}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
