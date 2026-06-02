import { describe, expect, it } from "vitest";

import type { GridRowOut } from "../reportTypes";
import { buildReportEvaluator } from "./useReportGridEvaluator";

function row(partial: Partial<GridRowOut> & Pick<GridRowOut, "key" | "kind">): GridRowOut {
  return {
    label: partial.key,
    format: {},
    cells: {},
    cell_formulas: {},
    formula: null,
    ...partial,
  };
}

const PERIODS = [202601, 202602];

describe("buildReportEvaluator", () => {
  it("returns bound cell values (coerced from Decimal strings)", () => {
    const rows = [row({ key: "b1", kind: "bound", cells: { 202601: "10.0000", 202602: "20" } })];
    const ev = buildReportEvaluator(rows, PERIODS);
    expect(ev.evalCell(0, 0).value).toBe(10);
    expect(ev.evalCell(1, 0).value).toBe(20);
  });

  it("evaluates a per-cell manual formula with absolute A1 refs", () => {
    const rows = [
      row({ key: "b1", kind: "bound", cells: { 202601: "10", 202602: "20" } }),
      row({ key: "m1", kind: "manual", cell_formulas: { 202602: "=A1" } }), // A1 = col A, row 1 => b1[period0]
    ];
    const ev = buildReportEvaluator(rows, PERIODS);
    expect(ev.evalCell(1, 1).value).toBe(10);
  });

  it("evaluates a formula row column-relative (A = current column)", () => {
    const rows = [
      row({ key: "b1", kind: "bound", cells: { 202601: "10", 202602: "20" } }),
      row({ key: "m1", kind: "manual", cells: { 202601: 5 } }),
      row({ key: "f1", kind: "formula", formula: "=A1+A2" }), // b1[col] + m1[col]
    ];
    const ev = buildReportEvaluator(rows, PERIODS);
    expect(ev.evalCell(0, 2).value).toBe(15); // 10 + 5
    expect(ev.evalCell(1, 2).value).toBe(20); // 20 + blank(0)
  });

  it("reports #REF for out-of-range references", () => {
    const rows = [row({ key: "f1", kind: "formula", formula: "=A9" })];
    const ev = buildReportEvaluator(rows, PERIODS);
    expect(ev.evalCell(0, 0).error).toBe("#REF");
  });

  it("detects circular references as #CYCLE", () => {
    const rows = [row({ key: "f1", kind: "formula", formula: "=A1" })]; // refers to itself at current column
    const ev = buildReportEvaluator(rows, PERIODS);
    expect(ev.evalCell(0, 0).error).toBe("#CYCLE");
  });
});
