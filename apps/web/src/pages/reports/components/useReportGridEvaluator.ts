import {
  evaluateFormula,
  FormulaError,
  isFormula,
  type FormulaErrorCode,
} from "../../forecast/formula";
import type { GridRowOut } from "../reportTypes";

export type CellResult = { value: number | null; error: FormulaErrorCode | null };

/**
 * Build a per-render evaluator over the report grid, reusing the shared Excel
 * formula engine (`formula.ts`). Coordinate convention: `col` = period index
 * (0-based, column letters A/B/C…), `row` = grid row index (0-based).
 *
 *  - bound rows: live value from the server (`cells[pk]`).
 *  - manual rows: per-cell formula (`cell_formulas[pk]`, absolute A1) or `cells[pk]`.
 *  - formula rows: a single row-level formula evaluated per column with A anchored
 *    at the CURRENT column, so `=A2+A3` means "row 2 + row 3 of this period".
 *
 * Memoized with a `visiting` set so circular references resolve to `#CYCLE`.
 */
export function buildReportEvaluator(rows: GridRowOut[], periodKeys: number[]) {
  const cache = new Map<string, CellResult>();
  const visiting = new Set<string>();

  function num(v: unknown): number | null {
    if (v === undefined || v === null || v === "") return null;
    const n = Number(v);
    return Number.isNaN(n) ? null : n;
  }

  function resolve(col: number, row: number): number | null {
    const res = evalCell(col, row);
    if (res.error) throw new FormulaError(res.error);
    return res.value;
  }

  function rawCompute(col: number, row: number): CellResult {
    if (col < 0 || row < 0 || row >= rows.length || col >= periodKeys.length) {
      throw new FormulaError("#REF");
    }
    const pk = periodKeys[col];
    const r = rows[row];
    if (r.kind === "group") return { value: null, error: null };
    if (r.kind === "bound") return { value: num(r.cells[pk]), error: null };
    if (r.kind === "manual") {
      const f = r.cell_formulas?.[pk];
      if (isFormula(f)) return { value: evaluateFormula(f as string, resolve), error: null };
      return { value: num(r.cells[pk]), error: null };
    }
    // formula row: column-relative, anchored at A = current column.
    // Cross-period refs beyond the grid boundary return null (treated as 0) rather than #REF.
    if (!isFormula(r.formula)) return { value: null, error: null };
    return {
      value: evaluateFormula(r.formula as string, (rc, rr) => {
        const absCol = rc + col;
        if (absCol < 0 || absCol >= periodKeys.length) return null;
        return resolve(absCol, rr);
      }),
      error: null,
    };
  }

  function evalCell(col: number, row: number): CellResult {
    const key = `${col},${row}`;
    const cached = cache.get(key);
    if (cached) return cached;
    if (visiting.has(key)) return { value: null, error: "#CYCLE" };
    visiting.add(key);
    let result: CellResult;
    try {
      result = rawCompute(col, row);
    } catch (e) {
      result = { value: null, error: e instanceof FormulaError ? e.code : "#ERROR" };
    } finally {
      visiting.delete(key);
    }
    cache.set(key, result);
    return result;
  }

  return { evalCell };
}
