import { describe, expect, it } from "vitest";

import { buildEvaluator } from "./ForecastPlanTab";
import type { CustomRow, DataRow, FormulaRow, SumRow } from "../../types/forecast";

/**
 * Repro for the reported bug: a custom-row KH cell with an Excel ref `=A<N>` pointing at a
 * formula row returned the value one row ABOVE the target. Mirrors the real grid:
 *   idx0 THU (data) · idx1 CL (formula {THU}) · idx2 ĐẦU KỲ (custom) · idx3 CUỐI KỲ (formula {CL}+{ĐẦU KỲ})
 * The custom row's Feb KH = "=A4" must equal CUỐI KỲ's Jan KH (= CL + ĐẦU KỲ = -19.2B + 30B = 10.8B).
 */
const JAN = 202601;
const FEB = 202602;
const periods = [
  { year: 2026, month: 1 },
  { year: 2026, month: 2 },
];

function rows(): [DataRow, FormulaRow, CustomRow, FormulaRow] {
  return [
    {
      id: "thu", rowType: "data", sortOrder: 0, listItemId: "thu", listItemName: "THU",
      amounts: { [JAN]: -19_200_628_545, [FEB]: -20_254_914_524 }, actuals: {}, formulas: {},
    },
    { id: "cl", rowType: "formula", sortOrder: 1, label: "CL", formula: "{THU}", flowType: null },
    {
      id: "dk", rowType: "custom", sortOrder: 2, label: "ĐẦU KỲ",
      amounts: { [JAN]: 30_000_000_000 }, formulas: { [FEB]: "=A4" }, actuals: {}, actualFormulas: {},
    },
    { id: "ck", rowType: "formula", sortOrder: 3, label: "CUỐI KỲ", formula: "{CL} + {ĐẦU KỲ}", flowType: null },
  ];
}

describe("cross-row Excel ref into a formula row", () => {
  it("CUỐI KỲ (row 4) Jan KH computes to 10.8B", () => {
    const ev = buildEvaluator(rows(), periods);
    // col 0 = Jan KH, row index 3 = CUỐI KỲ
    expect(ev.evalCell(0, 3).value).toBeCloseTo(10_799_371_455, 0);
  });

  it("ĐẦU KỲ Feb KH = '=A4' resolves to CUỐI KỲ Jan (10.8B), NOT ĐẦU KỲ Jan (30B)", () => {
    const ev = buildEvaluator(rows(), periods);
    // col 2 = Feb KH, row index 2 = ĐẦU KỲ
    expect(ev.evalCell(2, 2).value).toBeCloseTo(10_799_371_455, 0);
  });
});

/**
 * Regression: an UNRELATED formula row evaluated first (it references only THU) must not
 * force-evaluate CUỐI KỲ and pollute the shared cache with a #CYCLE-zeroed value. Repro
 * needs render-order evaluation over ONE evaluator (the live grid evaluates top-to-bottom).
 */
describe("formula-row cache pollution under render-order evaluation", () => {
  const JAN2 = 202601;
  const FEB2 = 202602;
  const ps = [{ year: 2026, month: 1 }, { year: 2026, month: 2 }];
  const grid = (): (DataRow | FormulaRow | CustomRow)[] => [
    { id: "thu", rowType: "data", sortOrder: 0, listItemId: "thu", listItemName: "THU",
      amounts: { [JAN2]: -19, [FEB2]: -20 }, actuals: {}, formulas: {} },
    { id: "unrel", rowType: "formula", sortOrder: 1, label: "UNREL", formula: "{THU}", flowType: null },
    { id: "cl", rowType: "formula", sortOrder: 2, label: "CL", formula: "{THU}", flowType: null },
    { id: "dk", rowType: "custom", sortOrder: 3, label: "DK",
      amounts: { [JAN2]: 30 }, formulas: { [FEB2]: "=A5" }, actuals: {}, actualFormulas: {} },
    { id: "ck", rowType: "formula", sortOrder: 4, label: "CK", formula: "{CL} + {DK}", flowType: null },
  ];

  it("DK Feb (=A5) stays correct (= CK Jan = 11) after a full render-order pass", () => {
    const rs = grid();
    const ev = buildEvaluator(rs, ps);
    // Replay what the grid render does, top to bottom, on the shared-cache evaluator.
    rs.forEach((r, i) => {
      if (r.rowType === "data") ps.forEach((_, pi) => ev.evalCell(pi * 2, i));
      else if (r.rowType === "custom") ps.forEach((_, pi) => { ev.evalCell(pi * 2, i); ev.evalCell(pi * 2 + 1, i); });
      else ev.formulaAt(r as FormulaRow, JAN2), ev.formulaAt(r as FormulaRow, FEB2);
    });
    // col 2 = Feb KH, row 3 = DK. =A5 -> CK Jan = CL(-19) + DK(30) = 11. Bug returned 30.
    expect(ev.evalCell(2, 3).value).toBe(11);
  });
});

/**
 * Σ rows sum the rows ticked in the ⚙ list (every data/custom row not excluded), regardless
 * of position — a section-header Σ sits ABOVE its data, so a positional range would miss it.
 */
describe("sumAt sums by include list, position-independent", () => {
  const JAN3 = 202601;
  const ps = [{ year: 2026, month: 1 }];
  it("a header Σ at the top sums the data rows below it (minus excluded)", () => {
    const rs: (SumRow | DataRow)[] = [
      { id: "tong", rowType: "sum", sortOrder: 0, label: "TỔNG", useRange: true, excludedRowIds: ["c"], flowType: "thu" },
      { id: "a", rowType: "data", sortOrder: 1, listItemId: "a", listItemName: "A", amounts: { [JAN3]: 10 }, actuals: {}, formulas: {} },
      { id: "b", rowType: "data", sortOrder: 2, listItemId: "b", listItemName: "B", amounts: { [JAN3]: 20 }, actuals: {}, formulas: {} },
      { id: "c", rowType: "data", sortOrder: 3, listItemId: "c", listItemName: "C", amounts: { [JAN3]: 5 }, actuals: {}, formulas: {} },
    ];
    const ev = buildEvaluator(rs, ps);
    // A + B (C excluded). Positional "sum above" would have given 0 (Σ is at the top).
    expect(ev.sumAt(rs[0] as SumRow, JAN3).kh).toBe(30);
  });
});
