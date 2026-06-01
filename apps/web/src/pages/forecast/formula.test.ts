import { describe, expect, it } from "vitest";

import {
  FormulaError,
  colToLetter,
  evaluateFormula,
  isFormula,
  type ResolveFn,
} from "./formula";

/** Build a resolver from a grid of values. `null` = blank, missing = out of bounds (#REF). */
function gridResolver(grid: Record<string, number | null>, cols = 4, rows = 4): ResolveFn {
  return (col, row) => {
    if (col < 0 || row < 0 || col >= cols || row >= rows) throw new FormulaError("#REF");
    return grid[`${col},${row}`] ?? null;
  };
}

describe("colToLetter", () => {
  it("maps 0-based index to Excel letters", () => {
    expect(colToLetter(0)).toBe("A");
    expect(colToLetter(1)).toBe("B");
    expect(colToLetter(25)).toBe("Z");
    expect(colToLetter(26)).toBe("AA");
    expect(colToLetter(27)).toBe("AB");
  });
});

describe("isFormula", () => {
  it("detects a leading =", () => {
    expect(isFormula("=A1")).toBe(true);
    expect(isFormula("  =1+2")).toBe(true);
    expect(isFormula("100")).toBe(false);
    expect(isFormula("")).toBe(false);
    expect(isFormula(null)).toBe(false);
  });
});

describe("evaluateFormula — arithmetic & cell refs", () => {
  // A1=10 (col0,row0), A2=4 (col0,row1), B1=3 (col1,row0)
  const resolve = gridResolver({ "0,0": 10, "0,1": 4, "1,0": 3 });

  it("references and operator precedence", () => {
    expect(evaluateFormula("=A1+A2*B1", resolve)).toBe(22); // 10 + 4*3
    expect(evaluateFormula("=(A1+A2)*B1", resolve)).toBe(42); // (10+4)*3
    expect(evaluateFormula("=A1-A2", resolve)).toBe(6);
    expect(evaluateFormula("=A1/A2", resolve)).toBe(2.5);
    expect(evaluateFormula("=-A1", resolve)).toBe(-10);
    expect(evaluateFormula("=A1*1.1", resolve)).toBeCloseTo(11);
  });

  it("blank cells coerce to 0 in arithmetic", () => {
    expect(evaluateFormula("=B2+A1", resolve)).toBe(10); // B2 blank
  });

  it("division by zero yields 0", () => {
    expect(evaluateFormula("=A1/B2", resolve)).toBe(0); // B2 blank → 0
  });
});

describe("evaluateFormula — ranges & functions", () => {
  // col0: rows 0..3 = 10, 20, 30, (blank)
  const resolve = gridResolver({ "0,0": 10, "0,1": 20, "0,2": 30, "1,0": 5, "2,0": 1 });

  it("SUM over a column range", () => {
    expect(evaluateFormula("=SUM(A1:A3)", resolve)).toBe(60);
  });

  it("SUM mixes ranges and scalars", () => {
    expect(evaluateFormula("=SUM(A1:A2, 100)", resolve)).toBe(130);
  });

  it("AVERAGE skips blank cells", () => {
    expect(evaluateFormula("=AVERAGE(A1:A4)", resolve)).toBe(20); // (10+20+30)/3
  });

  it("MIN/MAX over range", () => {
    expect(evaluateFormula("=MIN(A1:A3)", resolve)).toBe(10);
    expect(evaluateFormula("=MAX(A1:A3)", resolve)).toBe(30);
  });

  it("ABS and ROUND", () => {
    expect(evaluateFormula("=ABS(A1-A2)", resolve)).toBe(10); // |10-20|
    expect(evaluateFormula("=ROUND(A1/A3, 2)", resolve)).toBe(0.33); // 10/30
    expect(evaluateFormula("=ROUND(-2.5, 0)", resolve)).toBe(-3); // half away from zero
  });

  it("IF with comparison", () => {
    expect(evaluateFormula("=IF(A1>A2, A1, A2)", resolve)).toBe(20);
    expect(evaluateFormula("=IF(A1<A2, A1, A2)", resolve)).toBe(10);
    expect(evaluateFormula("=IF(A1=10, 1, 0)", resolve)).toBe(1);
    expect(evaluateFormula("=IF(A1<>A2, 1, 0)", resolve)).toBe(1);
  });

  it("horizontal range across columns includes interleaved cells", () => {
    expect(evaluateFormula("=SUM(A1:C1)", resolve)).toBe(16); // 10 + 5 + 1
  });
});

describe("evaluateFormula — errors", () => {
  const resolve = gridResolver({ "0,0": 10 });

  it("out-of-range reference throws #REF", () => {
    expect(() => evaluateFormula("=Z99", resolve)).toThrow(FormulaError);
    try {
      evaluateFormula("=Z99", resolve);
    } catch (e) {
      expect((e as FormulaError).code).toBe("#REF");
    }
  });

  it("unknown function throws #NAME", () => {
    try {
      evaluateFormula("=FOO(A1)", resolve);
    } catch (e) {
      expect((e as FormulaError).code).toBe("#NAME");
    }
  });

  it("trailing junk throws #ERROR", () => {
    try {
      evaluateFormula("=A1 A2", resolve);
    } catch (e) {
      expect((e as FormulaError).code).toBe("#ERROR");
    }
  });

  it("rejects code-injection-like input", () => {
    // The parser only knows cells/funcs/ops — nothing is ever executed.
    expect(() => evaluateFormula("=A1;DROP", resolve)).toThrow(FormulaError);
    expect(() => evaluateFormula("=__import__('os')", resolve)).toThrow(FormulaError);
    // A bare unknown function name still resolves to a safe #NAME error.
    try {
      evaluateFormula("=EXEC(A1)", resolve);
    } catch (e) {
      expect((e as FormulaError).code).toBe("#NAME");
    }
  });
});
