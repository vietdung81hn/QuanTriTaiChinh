/**
 * Excel-style formula engine for the forecast grid.
 *
 * A formula string begins with `=` and may contain:
 *  - A1 cell references (column letters + 1-based row number): A1, B3, AA12
 *  - Range references inside function arguments: A1:A10, A1:C1
 *  - Functions: SUM, AVERAGE/AVG, MIN, MAX, ROUND, ABS, IF
 *  - Arithmetic operators + - * / ( ) and unary -, comparison > < >= <= = <>
 *
 * This module is a SAFE recursive-descent evaluator — no `eval`. Cell values are
 * supplied by an injected `resolve(col, row)` callback so the engine stays decoupled
 * from the grid (and unit-testable with a fake resolver).
 *
 * Coordinate convention: `col` and `row` are 0-based. The caller decides how the grid
 * maps onto columns/rows (see ForecastPlanTab `buildCellEvaluator`).
 */

export type FormulaErrorCode = "#REF" | "#NAME" | "#CYCLE" | "#ERROR";

export class FormulaError extends Error {
  code: FormulaErrorCode;
  constructor(code: FormulaErrorCode) {
    super(code);
    this.code = code;
  }
}

/** Resolve a cell to its value; `null` means the cell is blank. May throw FormulaError. */
export type ResolveFn = (col: number, row: number) => number | null;

export function isFormula(s: string | undefined | null): boolean {
  return !!s && s.trim().startsWith("=");
}

/** 0-based column index → Excel letters (0 → "A", 25 → "Z", 26 → "AA"). */
export function colToLetter(col: number): string {
  let s = "";
  let n = col + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** Excel letters → 0-based column index ("A" → 0, "AA" → 26). */
function lettersToCol(letters: string): number {
  let n = 0;
  for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

const FUNCTIONS = new Set(["SUM", "AVERAGE", "AVG", "MIN", "MAX", "ROUND", "ABS", "IF"]);

type Tok =
  | { t: "num"; v: number }
  | { t: "cell"; col: number; row: number }
  | { t: "func"; name: string }
  | { t: "op"; v: "+" | "-" | "*" | "/" }
  | { t: "lp" }
  | { t: "rp" }
  | { t: "comma" }
  | { t: "colon" }
  | { t: "cmp"; v: ">" | "<" | ">=" | "<=" | "=" | "<>" };

function tokenize(src: string): Tok[] {
  const toks: Tok[] = [];
  let i = 0;
  const isLetter = (c: string) => /[A-Za-z]/.test(c);
  const isDigit = (c: string) => /[0-9]/.test(c);
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (isLetter(c)) {
      let letters = "";
      while (i < src.length && isLetter(src[i])) letters += src[i++];
      if (i < src.length && isDigit(src[i])) {
        let digits = "";
        while (i < src.length && isDigit(src[i])) digits += src[i++];
        toks.push({ t: "cell", col: lettersToCol(letters), row: parseInt(digits, 10) - 1 });
      } else {
        toks.push({ t: "func", name: letters.toUpperCase() });
      }
      continue;
    }
    if (isDigit(c) || c === ".") {
      let num = "";
      while (i < src.length && /[0-9.]/.test(src[i])) num += src[i++];
      toks.push({ t: "num", v: parseFloat(num) || 0 });
      continue;
    }
    if (c === ">" || c === "<") {
      if (src[i + 1] === "=") { toks.push({ t: "cmp", v: (c + "=") as ">=" | "<=" }); i += 2; continue; }
      if (c === "<" && src[i + 1] === ">") { toks.push({ t: "cmp", v: "<>" }); i += 2; continue; }
      toks.push({ t: "cmp", v: c as ">" | "<" }); i++; continue;
    }
    if (c === "=") { toks.push({ t: "cmp", v: "=" }); i++; continue; }
    if (c === "+" || c === "-" || c === "*" || c === "/") { toks.push({ t: "op", v: c }); i++; continue; }
    if (c === "(") { toks.push({ t: "lp" }); i++; continue; }
    if (c === ")") { toks.push({ t: "rp" }); i++; continue; }
    if (c === ",") { toks.push({ t: "comma" }); i++; continue; }
    if (c === ":") { toks.push({ t: "colon" }); i++; continue; }
    throw new FormulaError("#ERROR");
  }
  return toks;
}

/** Evaluate a formula string (with or without the leading `=`) using `resolve`. */
export function evaluateFormula(src: string, resolve: ResolveFn): number {
  const body = src.trim().replace(/^=/, "");
  const toks = tokenize(body);
  let pos = 0;

  const peek = (): Tok | undefined => toks[pos];
  const consume = (): Tok => toks[pos++];

  const scalar = (col: number, row: number): number => resolve(col, row) ?? 0;

  function parseExpr(): number {
    const left = parseAdd();
    const p = peek();
    if (p && p.t === "cmp") {
      consume();
      const right = parseAdd();
      let res: boolean;
      switch (p.v) {
        case ">": res = left > right; break;
        case "<": res = left < right; break;
        case ">=": res = left >= right; break;
        case "<=": res = left <= right; break;
        case "=": res = left === right; break;
        case "<>": res = left !== right; break;
      }
      return res ? 1 : 0;
    }
    return left;
  }

  function parseAdd(): number {
    let left = parseTerm();
    let p = peek();
    while (p && p.t === "op" && (p.v === "+" || p.v === "-")) {
      consume();
      const right = parseTerm();
      left = p.v === "+" ? left + right : left - right;
      p = peek();
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseFactor();
    let p = peek();
    while (p && p.t === "op" && (p.v === "*" || p.v === "/")) {
      consume();
      const right = parseFactor();
      left = p.v === "*" ? left * right : right !== 0 ? left / right : 0;
      p = peek();
    }
    return left;
  }

  function parseFactor(): number {
    const p = peek();
    if (!p) throw new FormulaError("#ERROR");
    if (p.t === "num") { consume(); return p.v; }
    if (p.t === "op" && p.v === "-") { consume(); return -parseFactor(); }
    if (p.t === "op" && p.v === "+") { consume(); return parseFactor(); }
    if (p.t === "lp") { consume(); const v = parseExpr(); expect("rp"); return v; }
    if (p.t === "cell") { consume(); return scalar(p.col, p.row); }
    if (p.t === "func") return parseFunc();
    throw new FormulaError("#ERROR");
  }

  function expect(t: Tok["t"]): void {
    const p = peek();
    if (!p || p.t !== t) throw new FormulaError("#ERROR");
    consume();
  }

  function parseFunc(): number {
    const fn = consume() as Extract<Tok, { t: "func" }>;
    if (!FUNCTIONS.has(fn.name)) throw new FormulaError("#NAME");
    expect("lp");
    const args: (number | null)[][] = [];
    if (peek()?.t !== "rp") {
      args.push(parseArg());
      while (peek()?.t === "comma") { consume(); args.push(parseArg()); }
    }
    expect("rp");
    return applyFunc(fn.name, args);
  }

  /** A function argument: either a range (list of cell values) or a scalar expression. */
  function parseArg(): (number | null)[] {
    const p = peek();
    if (p && p.t === "cell" && toks[pos + 1]?.t === "colon") {
      const start = consume() as Extract<Tok, { t: "cell" }>;
      consume(); // colon
      const e = peek();
      if (!e || e.t !== "cell") throw new FormulaError("#ERROR");
      const end = consume() as Extract<Tok, { t: "cell" }>;
      return expandRange(start, end);
    }
    return [parseExpr()];
  }

  function expandRange(
    start: { col: number; row: number },
    end: { col: number; row: number },
  ): (number | null)[] {
    const c1 = Math.min(start.col, end.col), c2 = Math.max(start.col, end.col);
    const r1 = Math.min(start.row, end.row), r2 = Math.max(start.row, end.row);
    const out: (number | null)[] = [];
    for (let c = c1; c <= c2; c++) for (let r = r1; r <= r2; r++) out.push(resolve(c, r));
    return out;
  }

  const result = parseExpr();
  if (pos !== toks.length) throw new FormulaError("#ERROR");
  if (!isFinite(result)) throw new FormulaError("#ERROR");
  return result;
}

function applyFunc(name: string, args: (number | null)[][]): number {
  const flat = args.flat();
  const nums = flat.filter((x): x is number => x !== null);
  const val = (i: number): number => (args[i] && args[i].length ? args[i][0] ?? 0 : 0);
  switch (name) {
    case "SUM":
      return nums.reduce((a, b) => a + b, 0);
    case "AVERAGE":
    case "AVG":
      return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
    case "MIN":
      return nums.length ? Math.min(...nums) : 0;
    case "MAX":
      return nums.length ? Math.max(...nums) : 0;
    case "ABS":
      return Math.abs(val(0));
    case "ROUND": {
      const x = val(0), n = val(1);
      const f = Math.pow(10, n);
      return (Math.sign(x) * Math.round(Math.abs(x) * f)) / f;
    }
    case "IF":
      return val(0) !== 0 ? val(1) : val(2);
    default:
      throw new FormulaError("#NAME");
  }
}
