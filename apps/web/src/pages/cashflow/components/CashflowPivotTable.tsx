import type { CashflowCategoryPivot, CashflowCategoryPivotRow } from "../../../types/cashflow";
import { formatVND } from "../utils";

type Props = { data: CashflowCategoryPivot | undefined; loading: boolean };

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

function fmtVal(val: number): string {
  return val === 0 ? "" : formatVND(val);
}

function netCls(val: number): string {
  if (val > 0) return "net-positive";
  if (val < 0) return "net-negative";
  return "";
}

export function CashflowPivotTable({ data, loading }: Props) {
  if (loading) {
    return (
      <div className="pivot-table-wrapper">
        <div className="skeleton-block" style={{ height: 200 }} />
      </div>
    );
  }
  if (!data) return null;

  const year = data.year;
  const inflows = data.rows.filter((r) => r.flow_type === "inflow");
  const outflows = data.rows.filter((r) => r.flow_type === "outflow");

  function monthVal(row: CashflowCategoryPivotRow, m: number) {
    return Number(row.monthly[m] ?? 0);
  }

  // Section totals computed from rows — no extra backend data needed
  const inflowByMonth = Object.fromEntries(
    MONTHS.map((m) => [m, inflows.reduce((s, r) => s + monthVal(r, m), 0)])
  );
  const outflowByMonth = Object.fromEntries(
    MONTHS.map((m) => [m, outflows.reduce((s, r) => s + monthVal(r, m), 0)])
  );
  const inflowGrandTotal = inflows.reduce((s, r) => s + Number(r.grand_total), 0);
  const outflowGrandTotal = outflows.reduce((s, r) => s + Number(r.grand_total), 0);

  return (
    <div className="pivot-table-wrapper">
      <h4 className="pivot-table-title">Bảng Phân Tích Dòng Tiền Theo Hạng Mục</h4>
      <table className="pivot-table">
        <thead>
          <tr>
            <th className="pivot-col-num">#</th>
            <th className="sticky-col">LOẠI / TÊN HẠNG MỤC</th>
            {MONTHS.map((m) => <th key={m}>T{m}-{year}</th>)}
            <th>Tổng</th>
          </tr>
        </thead>
        <tbody>
          {/* ── DÒNG THU ─────────────────────────────── */}
          <tr className="section-header--inflow">
            <td className="pivot-col-num section-header-dash">−</td>
            <td className="sticky-col">↓ DÒNG THU</td>
            {MONTHS.map((m) => (
              <td key={m}>{fmtVal(inflowByMonth[m])}</td>
            ))}
            <td>{fmtVal(inflowGrandTotal)}</td>
          </tr>
          {inflows.map((row, idx) => (
            <tr key={row.category_name}>
              <td className="pivot-col-num">{idx + 1}</td>
              <td className="sticky-col">{row.category_name}</td>
              {MONTHS.map((m) => <td key={m}>{fmtVal(monthVal(row, m))}</td>)}
              <td>{fmtVal(Number(row.grand_total))}</td>
            </tr>
          ))}

          {/* ── DÒNG CHI ─────────────────────────────── */}
          <tr className="section-header--outflow">
            <td className="pivot-col-num section-header-dash">−</td>
            <td className="sticky-col">↑ DÒNG CHI</td>
            {MONTHS.map((m) => (
              <td key={m}>{fmtVal(outflowByMonth[m])}</td>
            ))}
            <td>{fmtVal(outflowGrandTotal)}</td>
          </tr>
          {outflows.map((row, idx) => (
            <tr key={row.category_name}>
              <td className="pivot-col-num">{idx + 1}</td>
              <td className="sticky-col">{row.category_name}</td>
              {MONTHS.map((m) => <td key={m}>{fmtVal(monthVal(row, m))}</td>)}
              <td>{fmtVal(Number(row.grand_total))}</td>
            </tr>
          ))}

          {/* ── DÒNG TIỀN THUẦN ──────────────────────── */}
          <tr className="net-row">
            <td className="pivot-col-num"></td>
            <td className="sticky-col">Dòng tiền thuần</td>
            {MONTHS.map((m) => {
              const val = Number(data.net_by_month[m] ?? 0);
              return <td key={m} className={netCls(val)}>{fmtVal(val)}</td>;
            })}
            {(() => {
              const gn = Number(data.grand_net);
              return <td className={netCls(gn)}>{fmtVal(gn)}</td>;
            })()}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
