import { colToLetter, isFormula } from "../../forecast/formula";
import type { GridRowOut } from "../reportTypes";
import { buildReportEvaluator } from "./useReportGridEvaluator";

export type Period = { year: number; month: number; key: number };

type Props = {
  rows: GridRowOut[];
  periods: Period[];
  /** Current raw text for a manual cell (formula "=…" or number). */
  editText: (rowKey: string, periodKey: number) => string;
  onEdit: (rowKey: string, periodKey: number, text: string) => void;
};

function fmt(n: number): string {
  return n.toLocaleString("vi-VN", { maximumFractionDigits: 0 });
}

export function ReportGrid({ rows, periods, editText, onEdit }: Props) {
  const periodKeys = periods.map((p) => p.key);
  const evaluator = buildReportEvaluator(rows, periodKeys);

  return (
    <div style={{ overflowX: "auto" }}>
      <table className="data-table" style={{ borderCollapse: "collapse", minWidth: 600 }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left", minWidth: 200, position: "sticky", left: 0, background: "#fff" }}>
              Chỉ tiêu
            </th>
            {periods.map((p) => (
              <th key={p.key} style={{ textAlign: "right", minWidth: 120 }}>
                T{p.month}/{p.year}
              </th>
            ))}
          </tr>
          <tr>
            <th style={{ textAlign: "left", position: "sticky", left: 0, background: "#fff", color: "#888" }}>
              &nbsp;
            </th>
            {periods.map((p, ci) => (
              <th key={p.key} style={{ textAlign: "right", color: "#888", fontWeight: 400 }}>
                {colToLetter(ci)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => {
            const fmtRow = r.format || {};
            const bold = !!fmtRow.bold || r.kind === "group" || r.kind === "formula";
            if (r.kind === "group") {
              return (
                <tr key={r.key}>
                  <td colSpan={periods.length + 1} style={{ fontWeight: 700, background: "#f5f5f5" }}>
                    {ri + 1}. {r.label}
                  </td>
                </tr>
              );
            }
            return (
              <tr key={r.key}>
                <td style={{ fontWeight: bold ? 600 : 400, position: "sticky", left: 0, background: "#fff" }}>
                  {ri + 1}. {r.label}
                </td>
                {periods.map((p, ci) => {
                  const res = evaluator.evalCell(ci, ri);
                  const display = res.error ? res.error : res.value != null ? fmt(res.value) : "";
                  if (r.kind === "manual") {
                    const raw = editText(r.key, p.key);
                    const showFormula = isFormula(raw);
                    return (
                      <td key={p.key} style={{ textAlign: "right" }}>
                        <input
                          value={raw}
                          onChange={(e) => onEdit(r.key, p.key, e.target.value)}
                          title={showFormula ? display : undefined}
                          style={{
                            width: "100%",
                            textAlign: "right",
                            border: "1px solid #ddd",
                            color: res.error ? "#c00" : showFormula ? "#0a6" : undefined,
                          }}
                        />
                      </td>
                    );
                  }
                  return (
                    <td
                      key={p.key}
                      style={{ textAlign: "right", fontWeight: bold ? 600 : 400, color: res.error ? "#c00" : undefined }}
                    >
                      {display}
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
