import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import type { CustomRow, DataRow, ForecastPlanOut, ForecastRow, FormulaRow, ListItemInfo, SumRow } from "../../types/forecast";
import { useCan } from "../../lib/CurrentUserContext";
import {
  deleteForecastPlan,
  fetchForecastPlan,
  fetchListItems,
  saveForecastPlan,
} from "./api";
import { ListItemDropdown } from "./ListItemDropdown";
import {
  FormulaError,
  type FormulaErrorCode,
  colToLetter,
  evaluateFormula,
  isFormula,
} from "./formula";

/** Result of evaluating one grid cell: a value, or an Excel-style error code. */
type CellResult = { value: number | null; error: string | null };

function fmt(n: number): string {
  if (!n) return "";
  return n.toLocaleString("vi-VN");
}

function parseMoney(s: string): number {
  return parseFloat(s.replace(/[^\d-]/g, "")) || 0;
}

type Period = { year: number; month: number };

function periodsInRange(startYear: number, startMonth: number, endYear: number, endMonth: number): Period[] {
  const out: Period[] = [];
  let y = startYear, m = startMonth;
  while (y < endYear || (y === endYear && m <= endMonth)) {
    out.push({ year: y, month: m });
    m++;
    if (m > 12) { m = 1; y++; }
  }
  return out;
}

function periodLabel(year: number, month: number): string {
  return `T${String(month).padStart(2, "0")}/${year}`;
}

function fmtVariance(cl: number): string {
  if (cl === 0) return "";
  return (cl > 0 ? "+" : "-") + fmt(Math.abs(cl));
}

function fmtPct(tt: number, kh: number): string {
  if (kh === 0) return "";
  const pct = (tt - kh) / kh * 100;
  return (pct >= 0 ? "+" : "") + pct.toFixed(1) + "%";
}

function tokenize(s: string): string[] {
  const toks: string[] = [];
  let i = 0;
  while (i < s.length) {
    if (/\s/.test(s[i])) { i++; continue; }
    if (/[+\-*/()]/.test(s[i])) { toks.push(s[i++]); continue; }
    if (/[\d.]/.test(s[i])) {
      let n = "";
      while (i < s.length && /[\d.]/.test(s[i])) n += s[i++];
      toks.push(n);
    } else { i++; }
  }
  return toks;
}

function evalTokens(tokens: string[]): number {
  let pos = 0;
  function peek() { return tokens[pos]; }
  function consume() { return tokens[pos++]; }
  function parseExpr(): number {
    let left = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = consume();
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }
  function parseTerm(): number {
    let left = parseFactor();
    while (peek() === "*" || peek() === "/") {
      const op = consume();
      const right = parseFactor();
      left = op === "*" ? left * right : right !== 0 ? left / right : 0;
    }
    return left;
  }
  function parseFactor(): number {
    if (peek() === "(") { consume(); const v = parseExpr(); consume(); return v; }
    if (peek() === "-") { consume(); return -parseFactor(); }
    const t = consume();
    return t !== undefined ? parseFloat(t) || 0 : 0;
  }
  try { const v = parseExpr(); return isFinite(v) ? v : 0; } catch { return 0; }
}

function evalFormulaStr(formula: string, values: Record<string, number>): number {
  const substituted = formula.replace(/\{([^}]+)\}/g, (_, name) => String(values[name] ?? 0));
  if (!/^[\d\s.+\-*/()]+$/.test(substituted)) return 0;
  return evalTokens(tokenize(substituted));
}

type Evaluator = {
  /** Evaluate one grid cell. col = periodIndex*2 + (0=KH, 1=TT); row = index in `rows`. */
  evalCell: (col: number, row: number) => CellResult;
  sumAt: (sumRow: SumRow, pk: number) => { kh: number; tt: number };
  formulaAt: (formulaRow: FormulaRow, pk: number) => { kh: number; tt: number };
};

/**
 * Build a per-render evaluator over the whole grid. Data-row KH cells may carry an
 * Excel formula (`=A1-A2`); everything resolves through `evalCell` so sum rows and
 * legacy `{name}` formula rows see formula-computed values. Memoized with a `visiting`
 * set so circular references resolve to `#CYCLE` instead of looping forever.
 */
export function buildEvaluator(rows: ForecastRow[], periods: Period[]): Evaluator {
  const periodIndex = new Map<number, number>();
  periods.forEach((p, i) => periodIndex.set(p.year * 100 + p.month, i));
  const cache = new Map<string, CellResult>();
  const visiting = new Set<string>();

  function dataKh(rowIdx: number, pk: number): number {
    const pi = periodIndex.get(pk);
    if (pi === undefined) return 0;
    return evalCell(pi * 2, rowIdx).value ?? 0;
  }

  function dataTt(rowIdx: number, pk: number): number {
    const pi = periodIndex.get(pk);
    if (pi === undefined) return 0;
    return evalCell(pi * 2 + 1, rowIdx).value ?? 0;
  }

  function sumAt(sumRow: SumRow, pk: number): { kh: number; tt: number } {
    // Sum the rows the user selected via the ⚙ "Bao gồm các dòng" list, regardless of
    // position: every data/custom row not in excludedRowIds. (Section-header Σ rows sit
    // above their data, so a positional range would miss them.)
    let kh = 0, tt = 0;
    rows.forEach((r, i) => {
      if (r.rowType !== "data" && r.rowType !== "custom") return;
      if (sumRow.excludedRowIds.includes(r.id)) return;
      kh += dataKh(i, pk);
      tt += dataTt(i, pk);
    });
    return { kh, tt };
  }

  function formulaAt(formulaRow: FormulaRow, pk: number): { kh: number; tt: number } {
    // Only evaluate the rows this formula actually references by {name}. Evaluating every
    // row would force-compute unrelated rows, creating spurious cross-row references whose
    // #CYCLE fallback (0) then pollutes the shared cache (see evaluator-crossref test).
    const refs = new Set(
      Array.from(formulaRow.formula.matchAll(/\{([^}]+)\}/g), (m) => m[1]),
    );
    const khMap: Record<string, number> = {};
    const ttMap: Record<string, number> = {};
    rows.forEach((r, i) => {
      if (r.id === formulaRow.id) return;
      const name = r.rowType === "data" ? r.listItemName : r.label;
      if (!refs.has(name)) return;
      if (r.rowType === "data") {
        khMap[name] = dataKh(i, pk);
        ttMap[name] = r.actuals[pk] ?? 0;
      } else if (r.rowType === "sum") {
        const s = sumAt(r, pk);
        khMap[name] = s.kh;
        ttMap[name] = s.tt;
      } else {
        // custom or formula row — resolve through evalCell (cycle-guarded).
        khMap[name] = dataKh(i, pk);
        ttMap[name] = dataTt(i, pk);
      }
    });
    return {
      kh: evalFormulaStr(formulaRow.formula, khMap),
      tt: evalFormulaStr(formulaRow.formula, ttMap),
    };
  }

  function resolve(col: number, row: number): number | null {
    const res = evalCell(col, row);
    if (res.error) throw new FormulaError(res.error as FormulaErrorCode);
    return res.value;
  }

  function rawCompute(col: number, row: number): CellResult {
    const p = col >> 1;
    const sub = col & 1;
    if (col < 0 || row < 0 || row >= rows.length || p >= periods.length) {
      throw new FormulaError("#REF");
    }
    const pk = periods[p].year * 100 + periods[p].month;
    const r = rows[row];
    if (r.rowType === "data") {
      if (sub === 1) return { value: r.actuals[pk] ?? null, error: null };
      const f = r.formulas[pk];
      if (isFormula(f)) return { value: evaluateFormula(f, resolve), error: null };
      return { value: pk in r.amounts ? r.amounts[pk] : null, error: null };
    }
    if (r.rowType === "custom") {
      if (sub === 1) {
        const af = r.actualFormulas[pk];
        if (isFormula(af)) return { value: evaluateFormula(af, resolve), error: null };
        return { value: pk in r.actuals ? r.actuals[pk] : null, error: null };
      }
      const f = r.formulas[pk];
      if (isFormula(f)) return { value: evaluateFormula(f, resolve), error: null };
      return { value: pk in r.amounts ? r.amounts[pk] : null, error: null };
    }
    if (r.rowType === "sum") {
      const s = sumAt(r, pk);
      return { value: sub === 1 ? s.tt : s.kh, error: null };
    }
    const fa = formulaAt(r, pk);
    return { value: sub === 1 ? fa.tt : fa.kh, error: null };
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

  return { evalCell, sumAt, formulaAt };
}

export function serverToRows(data: ForecastPlanOut): ForecastRow[] {
  return data.rows.map((r) => {
    if (r.row_type === "data") {
      const amounts: Record<number, number> = {};
      for (const [k, v] of Object.entries(r.amounts ?? {})) amounts[Number(k)] = parseFloat(String(v)) || 0;
      const actuals: Record<number, number> = {};
      for (const [k, v] of Object.entries(r.actuals ?? {})) actuals[Number(k)] = parseFloat(String(v)) || 0;
      const formulas: Record<number, string> = {};
      for (const [k, v] of Object.entries(r.formulas ?? {})) formulas[Number(k)] = String(v);
      return {
        id: r.id,
        rowType: "data" as const,
        sortOrder: r.sort_order,
        listItemId: r.list_item_id,
        listItemName: r.list_item_name,
        amounts,
        actuals,
        formulas,
        flowType: r.flow_type ?? null,
      } satisfies DataRow;
    } else if (r.row_type === "formula") {
      return {
        id: r.id,
        rowType: "formula" as const,
        sortOrder: r.sort_order,
        label: r.label,
        formula: r.formula,
        flowType: r.flow_type ?? null,
      } satisfies FormulaRow;
    } else if (r.row_type === "custom") {
      const amounts: Record<number, number> = {};
      for (const [k, v] of Object.entries(r.amounts ?? {})) amounts[Number(k)] = parseFloat(String(v)) || 0;
      const formulas: Record<number, string> = {};
      for (const [k, v] of Object.entries(r.formulas ?? {})) formulas[Number(k)] = String(v);
      const actuals: Record<number, number> = {};
      for (const [k, v] of Object.entries(r.actuals ?? {})) actuals[Number(k)] = parseFloat(String(v)) || 0;
      const actualFormulas: Record<number, string> = {};
      for (const [k, v] of Object.entries(r.actual_formulas ?? {})) actualFormulas[Number(k)] = String(v);
      return {
        id: r.id,
        rowType: "custom" as const,
        sortOrder: r.sort_order,
        label: r.label,
        amounts,
        formulas,
        actuals,
        actualFormulas,
        flowType: r.flow_type ?? null,
      } satisfies CustomRow;
    } else {
      return {
        id: r.id,
        rowType: "sum" as const,
        sortOrder: r.sort_order,
        label: r.label,
        useRange: r.use_range,
        excludedRowIds: r.excluded_row_ids ?? [],
        flowType: r.flow_type ?? null,
      } satisfies SumRow;
    }
  });
}

type Props = {
  startYear: number;
  startMonth: number;
  endYear: number;
  endMonth: number;
  tenantId?: string;
};

export function ForecastPlanTab({ startYear, startMonth, endYear, endMonth, tenantId }: Props) {
  const qc = useQueryClient();
  const canEdit = useCan("forecast.edit");
  const [rows, setRows] = useState<ForecastRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addSumMenuOpen, setAddSumMenuOpen] = useState(false);
  const addSumMenuRef = useRef<HTMLDivElement>(null);

  const periods = periodsInRange(startYear, startMonth, endYear, endMonth);

  const planQuery = useQuery({
    queryKey: ["forecast-plan", startYear, startMonth, endYear, endMonth, tenantId],
    queryFn: () => fetchForecastPlan(startYear, startMonth, endYear, endMonth, tenantId),
  });

  const listItemsQuery = useQuery({
    queryKey: ["forecast-list-items", startYear, tenantId],
    queryFn: () => fetchListItems(startYear, tenantId),
  });

  useEffect(() => {
    if (planQuery.data) {
      setRows(serverToRows(planQuery.data));
    }
  }, [planQuery.data]);

  const listItems: ListItemInfo[] = listItemsQuery.data ?? [];

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setRows((prev) => {
        const oldIdx = prev.findIndex((r) => r.id === active.id);
        const newIdx = prev.findIndex((r) => r.id === over.id);
        return arrayMove(prev, oldIdx, newIdx);
      });
    }
  }

  function addDataRow() {
    setRows((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        rowType: "data",
        sortOrder: prev.length,
        listItemId: "",
        listItemName: "",
        amounts: {},
        actuals: {},
        formulas: {},
        flowType: null,
      } satisfies DataRow,
    ]);
  }

  function addSumRow() {
    setRows((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        rowType: "sum",
        sortOrder: prev.length,
        label: "Tổng",
        useRange: true,
        excludedRowIds: [],
        flowType: null,
      } satisfies SumRow,
    ]);
  }

  function addFormulaRow() {
    setRows((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        rowType: "formula",
        sortOrder: prev.length,
        label: "Công thức mới",
        formula: "",
        flowType: null,
      } satisfies FormulaRow,
    ]);
  }

  function addCustomRow() {
    setRows((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        rowType: "custom",
        sortOrder: prev.length,
        label: "Dòng tùy chỉnh",
        amounts: {},
        formulas: {},
        actuals: {},
        actualFormulas: {},
        flowType: null,
      } satisfies CustomRow,
    ]);
  }

  function updateCustomRow(id: string, patch: Partial<CustomRow>) {
    setRows((prev) =>
      prev.map((r) => (r.id === id && r.rowType === "custom" ? { ...r, ...patch } : r)),
    );
  }

  function updateFormulaRow(id: string, patch: Partial<FormulaRow>) {
    setRows((prev) =>
      prev.map((r) => (r.id === id && r.rowType === "formula" ? { ...r, ...patch } : r)),
    );
  }

  useEffect(() => {
    if (!addSumMenuOpen) return;
    function h(e: MouseEvent) {
      if (!addSumMenuRef.current?.contains(e.target as Node)) setAddSumMenuOpen(false);
    }
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [addSumMenuOpen]);

  function removeRow(id: string) {
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  function updateDataRow(id: string, patch: Partial<DataRow>) {
    setRows((prev) =>
      prev.map((r) => (r.id === id && r.rowType === "data" ? { ...r, ...patch } : r)),
    );
  }

  function updateSumRow(id: string, patch: Partial<SumRow>) {
    setRows((prev) =>
      prev.map((r) => (r.id === id && r.rowType === "sum" ? { ...r, ...patch } : r)),
    );
  }

  /** Commit a cell edit: a leading `=` stores an Excel formula, otherwise a number.
   *  sub 0 = KH (plan) for data/custom rows; sub 1 = TT (actual), custom rows only. */
  function setCell(rowId: string, periodKey: number, sub: 0 | 1, text: string) {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        const t = text.trim();
        if (sub === 1) {
          if (r.rowType !== "custom") return r;
          const actuals = { ...r.actuals };
          const actualFormulas = { ...r.actualFormulas };
          if (isFormula(t)) {
            actualFormulas[periodKey] = t;
          } else {
            delete actualFormulas[periodKey];
            actuals[periodKey] = parseMoney(text);
          }
          return { ...r, actuals, actualFormulas };
        }
        if (r.rowType !== "data" && r.rowType !== "custom") return r;
        const amounts = { ...r.amounts };
        const formulas = { ...r.formulas };
        if (isFormula(t)) {
          formulas[periodKey] = t;
        } else {
          delete formulas[periodKey];
          amounts[periodKey] = parseMoney(text);
        }
        return { ...r, amounts, formulas };
      }),
    );
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const evaluator = buildEvaluator(rows, periods);
      const payload = {
        start_year: startYear,
        start_month: startMonth,
        end_year: endYear,
        end_month: endMonth,
        rows: rows.map((r, i) => {
          if (r.rowType === "data") {
            // Cache the computed value of each formula cell so other consumers read a number.
            const amounts: Record<number, number> = {};
            const formulas: Record<number, string> = {};
            periods.forEach(({ year, month }, pi) => {
              const pk = year * 100 + month;
              const f = r.formulas[pk];
              if (isFormula(f)) {
                formulas[pk] = f;
                amounts[pk] = evaluator.evalCell(pi * 2, i).value ?? 0;
              } else if (r.amounts[pk]) {
                amounts[pk] = r.amounts[pk];
              }
            });
            return {
              id: r.id,
              row_type: "data" as const,
              sort_order: i,
              list_item_id: r.listItemId,
              list_item_name: r.listItemName,
              amounts,
              formulas,
              flow_type: r.flowType ?? null,
            };
          } else if (r.rowType === "formula") {
            return {
              id: r.id,
              row_type: "formula" as const,
              sort_order: i,
              label: r.label,
              formula: r.formula,
              flow_type: r.flowType,
            };
          } else if (r.rowType === "custom") {
            const amounts: Record<number, number> = {};
            const formulas: Record<number, string> = {};
            const actuals: Record<number, number> = {};
            const actualFormulas: Record<number, string> = {};
            periods.forEach(({ year, month }, pi) => {
              const pk = year * 100 + month;
              const f = r.formulas[pk];
              if (isFormula(f)) {
                formulas[pk] = f;
                amounts[pk] = evaluator.evalCell(pi * 2, i).value ?? 0;
              } else if (r.amounts[pk]) {
                amounts[pk] = r.amounts[pk];
              }
              const af = r.actualFormulas[pk];
              if (isFormula(af)) {
                actualFormulas[pk] = af;
                actuals[pk] = evaluator.evalCell(pi * 2 + 1, i).value ?? 0;
              } else if (r.actuals[pk]) {
                actuals[pk] = r.actuals[pk];
              }
            });
            return {
              id: r.id,
              row_type: "custom" as const,
              sort_order: i,
              label: r.label,
              amounts,
              formulas,
              actuals,
              actual_formulas: actualFormulas,
              flow_type: r.flowType ?? null,
            };
          } else {
            return {
              id: r.id,
              row_type: "sum" as const,
              sort_order: i,
              label: r.label,
              use_range: r.useRange,
              excluded_row_ids: r.excludedRowIds,
              flow_type: r.flowType,
            };
          }
        }),
      };
      await saveForecastPlan(payload, tenantId);
      qc.invalidateQueries({ queryKey: ["forecast-plan", startYear, startMonth, endYear, endMonth, tenantId] });
    } catch (e: any) {
      setError(e?.message ?? "Lưu thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirm(`Xóa toàn bộ kế hoạch ${periodLabel(startYear, startMonth)} – ${periodLabel(endYear, endMonth)}?`)) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteForecastPlan(startYear, startMonth, endYear, endMonth, tenantId);
      setRows([]);
      qc.invalidateQueries({ queryKey: ["forecast-plan", startYear, startMonth, endYear, endMonth, tenantId] });
    } catch (e: any) {
      setError(e?.message ?? "Xóa thất bại");
    } finally {
      setDeleting(false);
    }
  }

  if (planQuery.isLoading) return <div className="loading">Đang tải...</div>;
  if (planQuery.isError) return <div className="error-msg">Lỗi tải dữ liệu: {String((planQuery.error as any)?.message)}</div>;

  const evaluator = buildEvaluator(rows, periods);

  return (
    <div className="forecast-plan">
      {listItemsQuery.isError && (
        <div className="error-msg">Không tải được danh sách mã thống kê: {String((listItemsQuery.error as any)?.message)}</div>
      )}
      {/* Toolbar */}
      <div className="forecast-toolbar">
        {canEdit && (
          <button className="btn btn-outline" onClick={addDataRow}>
            + Thêm dòng
          </button>
        )}
        {/* debug: remove after verify */}
        <span style={{ fontSize: 11, color: "#888" }}>
          {listItemsQuery.isLoading && "⏳ Đang tải mã TK..."}
          {listItemsQuery.isError && `❌ Lỗi: ${(listItemsQuery.error as any)?.message}`}
          {listItemsQuery.isSuccess && `✅ ${listItems.length} mã TK`}
        </span>
        {canEdit && (
          <div ref={addSumMenuRef} style={{ position: "relative" }}>
            <button
              className="btn btn-outline btn-outline-purple"
              onClick={() => setAddSumMenuOpen((v) => !v)}
            >
              + Thêm dòng SUM ▾
            </button>
            {addSumMenuOpen && (
              <div className="fc-add-menu">
                <button
                  className="fc-add-menu-item"
                  onClick={() => { addSumRow(); setAddSumMenuOpen(false); }}
                >
                  Σ&nbsp; Tổng tự động
                </button>
                <button
                  className="fc-add-menu-item"
                  onClick={() => { addFormulaRow(); setAddSumMenuOpen(false); }}
                >
                  ƒ&nbsp; Công thức (+-×÷)
                </button>
                <button
                  className="fc-add-menu-item"
                  onClick={() => { addCustomRow(); setAddSumMenuOpen(false); }}
                >
                  ✎&nbsp; Dòng tùy chỉnh
                </button>
              </div>
            )}
          </div>
        )}
        <div style={{ flex: 1 }} />
        <button className="btn btn-outline" onClick={() => qc.invalidateQueries({ queryKey: ["forecast-plan", startYear, startMonth, endYear, endMonth, tenantId] })}>
          Làm mới
        </button>
        {canEdit && (
          <>
            <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
              {saving ? "Đang lưu..." : "Lưu kế hoạch"}
            </button>
            <button className="btn btn-danger" onClick={handleDelete} disabled={deleting}>
              Xóa dữ liệu
            </button>
          </>
        )}
      </div>

      {error && <div className="error-msg" style={{ marginBottom: 8 }}>{error}</div>}

      {/* Table */}
      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <SortableContext items={rows.map((r) => r.id)} strategy={verticalListSortingStrategy}>
      <div className="forecast-table-wrap">
        <table className="forecast-table">
          <thead>
            <tr>
              <th className="forecast-col-gutter" rowSpan={3}>#</th>
              <th className="forecast-col-label" rowSpan={3}>Danh mục</th>
              {periods.map(({ year, month }) => (
                <th key={year * 100 + month} colSpan={4} className="forecast-col-month">
                  {periodLabel(year, month)}
                </th>
              ))}
              <th rowSpan={3} className="forecast-col-action"></th>
            </tr>
            <tr>
              {periods.map(({ year, month }) => (
                <Fragment key={year * 100 + month}>
                  <th className="forecast-col-sub forecast-mstart">KH</th>
                  <th className="forecast-col-sub forecast-col-sub-tt">TT</th>
                  <th className="forecast-col-sub">CL</th>
                  <th className="forecast-col-sub forecast-col-sub-pct">%</th>
                </Fragment>
              ))}
            </tr>
            <tr>
              {periods.map(({ year, month }, pi) => (
                <Fragment key={year * 100 + month}>
                  <th className="forecast-col-letter forecast-mstart">{colToLetter(pi * 2)}</th>
                  <th className="forecast-col-letter">{colToLetter(pi * 2 + 1)}</th>
                  <th className="forecast-col-letter"></th>
                  <th className="forecast-col-letter"></th>
                </Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={3 + periods.length * 4} style={{ textAlign: "center", padding: 24, color: "#888" }}>
                  Chưa có dòng nào. Bấm "+ Thêm dòng" để bắt đầu.
                </td>
              </tr>
            )}
            {rows.map((row, rowIdx) => {
              if (row.rowType === "data") {
                const khResults = Object.fromEntries(
                  periods.map(({ year, month }, pi) => {
                    const pk = year * 100 + month;
                    return [pk, evaluator.evalCell(pi * 2, rowIdx)];
                  }),
                ) as Record<number, CellResult>;
                return (
                  <DataRowComp
                    key={row.id}
                    row={row}
                    rowNumber={rowIdx + 1}
                    periods={periods}
                    listItems={listItems}
                    khResults={khResults}
                    canEdit={canEdit}
                    onChangeItem={(id, name) =>
                      updateDataRow(row.id, { listItemId: id, listItemName: name })
                    }
                    onFlowTypeChange={(ft) => updateDataRow(row.id, { flowType: ft })}
                    onCommitCell={(periodKey, text) => setCell(row.id, periodKey, 0, text)}
                    onRemove={() => removeRow(row.id)}
                  />
                );
              } else if (row.rowType === "custom") {
                const khResults = Object.fromEntries(
                  periods.map(({ year, month }, pi) => {
                    const pk = year * 100 + month;
                    return [pk, evaluator.evalCell(pi * 2, rowIdx)];
                  }),
                ) as Record<number, CellResult>;
                const ttResults = Object.fromEntries(
                  periods.map(({ year, month }, pi) => {
                    const pk = year * 100 + month;
                    return [pk, evaluator.evalCell(pi * 2 + 1, rowIdx)];
                  }),
                ) as Record<number, CellResult>;
                return (
                  <CustomRowComp
                    key={row.id}
                    row={row}
                    rowNumber={rowIdx + 1}
                    periods={periods}
                    khResults={khResults}
                    ttResults={ttResults}
                    canEdit={canEdit}
                    onLabelChange={(label) => updateCustomRow(row.id, { label })}
                    onFlowTypeChange={(ft) => updateCustomRow(row.id, { flowType: ft })}
                    onCommitCell={(periodKey, text) => setCell(row.id, periodKey, 0, text)}
                    onCommitTtCell={(periodKey, text) => setCell(row.id, periodKey, 1, text)}
                    onRemove={() => removeRow(row.id)}
                  />
                );
              } else if (row.rowType === "formula") {
                const formulaAmounts = Object.fromEntries(
                  periods.map(({ year, month }) => {
                    const pk = year * 100 + month;
                    return [pk, evaluator.formulaAt(row, pk)];
                  }),
                );
                return (
                  <FormulaRowComp
                    key={row.id}
                    row={row}
                    rowNumber={rowIdx + 1}
                    periods={periods}
                    amounts={formulaAmounts}
                    otherRows={rows.filter((r) => r.id !== row.id)}
                    canEdit={canEdit}
                    onUpdate={(patch) => updateFormulaRow(row.id, patch)}
                    onRemove={() => removeRow(row.id)}
                  />
                );
              } else {
                const sums = Object.fromEntries(
                  periods.map(({ year, month }) => {
                    const pk = year * 100 + month;
                    return [pk, evaluator.sumAt(row, pk)];
                  }),
                );
                return (
                  <SumRowComp
                    key={row.id}
                    row={row}
                    rowNumber={rowIdx + 1}
                    periods={periods}
                    sums={sums}
                    selectableRows={rows.filter((r): r is DataRow | CustomRow => r.rowType === "data" || r.rowType === "custom")}
                    canEdit={canEdit}
                    onLabelChange={(label) => updateSumRow(row.id, { label })}
                    onFlowTypeChange={(ft) => updateSumRow(row.id, { flowType: ft })}
                    onToggleExclude={(rowId) =>
                      updateSumRow(row.id, {
                        excludedRowIds: row.excludedRowIds.includes(rowId)
                          ? row.excludedRowIds.filter((id) => id !== rowId)
                          : [...row.excludedRowIds, rowId],
                      })
                    }
                    onRemove={() => removeRow(row.id)}
                  />
                );
              }
            })}
          </tbody>
        </table>
      </div>
      </SortableContext>
      </DndContext>
    </div>
  );
}

type DataRowProps = {
  row: DataRow;
  rowNumber: number;
  periods: Period[];
  listItems: ListItemInfo[];
  khResults: Record<number, CellResult>;
  canEdit: boolean;
  onChangeItem: (id: string, name: string) => void;
  onFlowTypeChange: (ft: "thu" | "chi" | null) => void;
  onCommitCell: (periodKey: number, text: string) => void;
  onRemove: () => void;
};

/** A KH cell: shows the computed value (or error) when blurred, the editable text when focused. */
function KhCell({ formula, amount, result, onCommit, readOnly = false }: {
  formula: string | undefined;
  amount: number;
  result: CellResult;
  onCommit: (text: string) => void;
  readOnly?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState("");
  const hasFormula = isFormula(formula);
  const editText = hasFormula ? (formula as string) : amount ? fmt(amount) : "";
  const display = result.error ? result.error : result.value ? fmt(result.value) : "";
  const shown = focused && !readOnly ? draft : display;
  return (
    <input
      type="text"
      className={`forecast-amount-input${result.error ? " forecast-cell-error" : ""}${hasFormula ? " forecast-cell-has-formula" : ""}`}
      value={shown}
      size={Math.max(5, shown.length + 1)}
      readOnly={readOnly}
      title={hasFormula ? (formula as string) : undefined}
      onFocus={readOnly ? undefined : (e) => { setDraft(editText); setFocused(true); const t = e.currentTarget; setTimeout(() => t.select(), 0); }}
      onChange={readOnly ? undefined : (e) => setDraft(e.target.value)}
      onBlur={readOnly ? undefined : () => { setFocused(false); onCommit(draft); }}
      placeholder={readOnly ? "" : "0"}
    />
  );
}

function DataRowComp({ row, rowNumber, periods, listItems, khResults, canEdit, onChangeItem, onFlowTypeChange, onCommitCell, onRemove }: DataRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: row.id });
  return (
    <tr
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }}
      className="forecast-data-row"
    >
      <td className="forecast-col-gutter">{rowNumber}</td>
      <td className="forecast-col-label">
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          {canEdit && <span className="drag-handle" {...attributes} {...listeners}>⠿</span>}
          {canEdit ? (
            <ListItemDropdown value={row.listItemId} items={listItems} onChange={onChangeItem} />
          ) : (
            <span className="forecast-label-static">{row.listItemName || row.listItemId || "—"}</span>
          )}
          <div className="flow-type-toggle">
            <button
              type="button"
              className={`flow-type-btn${row.flowType === "thu" ? " active-thu" : ""}`}
              onClick={() => onFlowTypeChange(row.flowType === "thu" ? null : "thu")}
              title="Đánh dấu dòng này là Thu"
              disabled={!canEdit}
            >Thu</button>
            <button
              type="button"
              className={`flow-type-btn${row.flowType === "chi" ? " active-chi" : ""}`}
              onClick={() => onFlowTypeChange(row.flowType === "chi" ? null : "chi")}
              title="Đánh dấu dòng này là Chi"
              disabled={!canEdit}
            >Chi</button>
          </div>
        </div>
      </td>
      {periods.map(({ year, month }) => {
        const pk = year * 100 + month;
        const result = khResults[pk] ?? { value: null, error: null };
        const kh = result.value ?? 0;
        const tt = row.actuals[pk] ?? 0;
        const cl = tt - kh;
        return (
          <Fragment key={pk}>
            <td className="forecast-cell-kh">
              <KhCell
                formula={row.formulas[pk]}
                amount={row.amounts[pk] ?? 0}
                result={result}
                onCommit={(text) => onCommitCell(pk, text)}
                readOnly={!canEdit}
              />
            </td>
            <td className="forecast-cell-tt">
              {tt ? fmt(tt) : ""}
            </td>
            <td className={`forecast-cell-cl${cl > 0 ? " forecast-variance-pos" : cl < 0 ? " forecast-variance-neg" : ""}`}>
              {fmtVariance(cl)}
            </td>
            <td className={`forecast-cell-pct${cl > 0 ? " forecast-variance-pos" : cl < 0 ? " forecast-variance-neg" : ""}`}>
              {fmtPct(tt, kh)}
            </td>
          </Fragment>
        );
      })}
      <td className="forecast-col-action">
        {canEdit && (
          <button type="button" className="forecast-remove-btn" onClick={onRemove} title="Xóa dòng">
            ✕
          </button>
        )}
      </td>
    </tr>
  );
}

type CustomRowProps = {
  row: CustomRow;
  rowNumber: number;
  periods: Period[];
  khResults: Record<number, CellResult>;
  ttResults: Record<number, CellResult>;
  canEdit: boolean;
  onLabelChange: (label: string) => void;
  onFlowTypeChange: (ft: "thu" | "chi" | null) => void;
  onCommitCell: (periodKey: number, text: string) => void;
  onCommitTtCell: (periodKey: number, text: string) => void;
  onRemove: () => void;
};

function CustomRowComp({ row, rowNumber, periods, khResults, ttResults, canEdit, onLabelChange, onFlowTypeChange, onCommitCell, onCommitTtCell, onRemove }: CustomRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: row.id });
  return (
    <tr
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }}
      className="forecast-data-row forecast-custom-row"
    >
      <td className="forecast-col-gutter">{rowNumber}</td>
      <td className="forecast-col-label">
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          {canEdit && <span className="drag-handle" {...attributes} {...listeners}>⠿</span>}
          <input
            type="text"
            className="forecast-label-input"
            value={row.label}
            onChange={(e) => onLabelChange(e.target.value)}
            placeholder="Tên dòng"
            readOnly={!canEdit}
          />
          <div className="flow-type-toggle">
            <button
              type="button"
              className={`flow-type-btn${row.flowType === "thu" ? " active-thu" : ""}`}
              onClick={() => onFlowTypeChange(row.flowType === "thu" ? null : "thu")}
              title="Đánh dấu dòng này là Thu"
              disabled={!canEdit}
            >Thu</button>
            <button
              type="button"
              className={`flow-type-btn${row.flowType === "chi" ? " active-chi" : ""}`}
              onClick={() => onFlowTypeChange(row.flowType === "chi" ? null : "chi")}
              title="Đánh dấu dòng này là Chi"
              disabled={!canEdit}
            >Chi</button>
          </div>
        </div>
      </td>
      {periods.map(({ year, month }) => {
        const pk = year * 100 + month;
        const khResult = khResults[pk] ?? { value: null, error: null };
        const ttResult = ttResults[pk] ?? { value: null, error: null };
        const kh = khResult.value ?? 0;
        const tt = ttResult.value ?? 0;
        const cl = tt - kh;
        return (
          <Fragment key={pk}>
            <td className="forecast-cell-kh">
              <KhCell
                formula={row.formulas[pk]}
                amount={row.amounts[pk] ?? 0}
                result={khResult}
                onCommit={(text) => onCommitCell(pk, text)}
                readOnly={!canEdit}
              />
            </td>
            <td className="forecast-cell-tt">
              <KhCell
                formula={row.actualFormulas[pk]}
                amount={row.actuals[pk] ?? 0}
                result={ttResult}
                onCommit={(text) => onCommitTtCell(pk, text)}
                readOnly={!canEdit}
              />
            </td>
            <td className={`forecast-cell-cl${cl > 0 ? " forecast-variance-pos" : cl < 0 ? " forecast-variance-neg" : ""}`}>
              {fmtVariance(cl)}
            </td>
            <td className={`forecast-cell-pct${cl > 0 ? " forecast-variance-pos" : cl < 0 ? " forecast-variance-neg" : ""}`}>
              {fmtPct(tt, kh)}
            </td>
          </Fragment>
        );
      })}
      <td className="forecast-col-action">
        {canEdit && (
          <button type="button" className="forecast-remove-btn" onClick={onRemove} title="Xóa dòng">
            ✕
          </button>
        )}
      </td>
    </tr>
  );
}

type SumRowProps = {
  row: SumRow;
  rowNumber: number;
  periods: Period[];
  sums: Record<number, { kh: number; tt: number }>;
  selectableRows: (DataRow | CustomRow)[];
  canEdit: boolean;
  onLabelChange: (label: string) => void;
  onFlowTypeChange: (ft: "thu" | "chi" | null) => void;
  onToggleExclude: (rowId: string) => void;
  onRemove: () => void;
};

function SumRowComp({ row, rowNumber, periods, sums, selectableRows, canEdit, onLabelChange, onFlowTypeChange, onToggleExclude, onRemove }: SumRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: row.id });
  const [showConfig, setShowConfig] = useState(false);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});
  const btnRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  function openConfig() {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const spaceAbove = rect.top - 8;
    const style: React.CSSProperties = { position: "fixed", left: rect.left, zIndex: 9999, overflowY: "auto" };
    if (spaceBelow >= 120 || spaceBelow >= spaceAbove) {
      style.top = rect.bottom + 4;
      style.maxHeight = spaceBelow;
    } else {
      style.bottom = window.innerHeight - rect.top + 4;
      style.maxHeight = spaceAbove;
    }
    setMenuStyle(style);
    setShowConfig(true);
  }

  useEffect(() => {
    if (!showConfig) return;
    function handleMouse(e: MouseEvent) {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || popupRef.current?.contains(t)) return;
      setShowConfig(false);
    }
    function handleScroll(e: Event) {
      if (popupRef.current?.contains(e.target as Node)) return;
      setShowConfig(false);
    }
    document.addEventListener("mousedown", handleMouse);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("mousedown", handleMouse);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [showConfig]);

  const popup = showConfig
    ? createPortal(
        <div ref={popupRef} className="sum-config-popup" style={menuStyle}>
          <div className="sum-config-title">Bao gồm các dòng:</div>
          {selectableRows.length === 0 ? (
            <div style={{ color: "#888", fontSize: 12 }}>Không có dòng dữ liệu</div>
          ) : (
            selectableRows.map((dr) => (
              <label key={dr.id} className="sum-config-item">
                <input
                  type="checkbox"
                  checked={!row.excludedRowIds.includes(dr.id)}
                  onChange={() => onToggleExclude(dr.id)}
                />
                <span>
                  {dr.rowType === "data"
                    ? (dr.listItemName || dr.listItemId || "(chưa chọn)")
                    : (dr.label || "(chưa đặt tên)")}
                </span>
              </label>
            ))
          )}
        </div>,
        document.body,
      )
    : null;

  return (
    <tr
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }}
      className="forecast-sum-row"
    >
      <td className="forecast-col-gutter">{rowNumber}</td>
      <td className="forecast-col-label">
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {canEdit && <span className="drag-handle" {...attributes} {...listeners}>⠿</span>}
          <span className="sum-sigma">Σ</span>
          <input
            type="text"
            className="forecast-label-input"
            value={row.label}
            onChange={(e) => onLabelChange(e.target.value)}
            readOnly={!canEdit}
          />
          <div className="flow-type-toggle">
            <button
              type="button"
              className={`flow-type-btn${row.flowType === "thu" ? " active-thu" : ""}`}
              onClick={() => onFlowTypeChange(row.flowType === "thu" ? null : "thu")}
              title="Đánh dấu là Thu"
              disabled={!canEdit}
            >Thu</button>
            <button
              type="button"
              className={`flow-type-btn${row.flowType === "chi" ? " active-chi" : ""}`}
              onClick={() => onFlowTypeChange(row.flowType === "chi" ? null : "chi")}
              title="Đánh dấu là Chi"
              disabled={!canEdit}
            >Chi</button>
          </div>
          {canEdit && (
            <button
              ref={btnRef}
              type="button"
              className="forecast-config-btn"
              onClick={() => showConfig ? setShowConfig(false) : openConfig()}
              title="Cấu hình dòng SUM"
            >
              ⚙
            </button>
          )}
          {popup}
        </div>
      </td>
      {periods.map(({ year, month }) => {
        const pk = year * 100 + month;
        const { kh, tt } = sums[pk] ?? { kh: 0, tt: 0 };
        const cl = tt - kh;
        return (
          <Fragment key={pk}>
            <td className="forecast-cell-kh forecast-cell-sum">
              {kh ? fmt(kh) : ""}
            </td>
            <td className="forecast-cell-tt forecast-cell-sum">
              {tt ? fmt(tt) : ""}
            </td>
            <td className={`forecast-cell-cl forecast-cell-sum${cl > 0 ? " forecast-variance-pos" : cl < 0 ? " forecast-variance-neg" : ""}`}>
              {fmtVariance(cl)}
            </td>
            <td className={`forecast-cell-pct forecast-cell-sum${cl > 0 ? " forecast-variance-pos" : cl < 0 ? " forecast-variance-neg" : ""}`}>
              {fmtPct(tt, kh)}
            </td>
          </Fragment>
        );
      })}
      <td className="forecast-col-action">
        {canEdit && (
          <button type="button" className="forecast-remove-btn" onClick={onRemove} title="Xóa dòng">
            ✕
          </button>
        )}
      </td>
    </tr>
  );
}

type FormulaRowProps = {
  row: FormulaRow;
  rowNumber: number;
  periods: Period[];
  amounts: Record<number, { kh: number; tt: number }>;
  otherRows: ForecastRow[];
  canEdit: boolean;
  onUpdate: (patch: Partial<FormulaRow>) => void;
  onRemove: () => void;
};

function FormulaRowComp({ row, rowNumber, periods, amounts, otherRows, canEdit, onUpdate, onRemove }: FormulaRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: row.id });
  const [showConfig, setShowConfig] = useState(false);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});
  const btnRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [editLabel, setEditLabel] = useState(row.label);
  const [editFormula, setEditFormula] = useState(row.formula);
  const cursorPos = useRef(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function openConfig() {
    setEditLabel(row.label);
    setEditFormula(row.formula);
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const spaceAbove = rect.top - 8;
    const style: React.CSSProperties = { position: "fixed", left: Math.max(8, rect.left - 200), zIndex: 9999, overflowY: "auto" };
    if (spaceBelow >= 120 || spaceBelow >= spaceAbove) {
      style.top = rect.bottom + 4;
      style.maxHeight = spaceBelow;
    } else {
      style.bottom = window.innerHeight - rect.top + 4;
      style.maxHeight = spaceAbove;
    }
    setMenuStyle(style);
    setShowConfig(true);
  }

  function saveConfig() {
    onUpdate({ label: editLabel, formula: editFormula });
    setShowConfig(false);
  }

  function insertRef(name: string) {
    const ref = `{${name}}`;
    const pos = cursorPos.current;
    const next = editFormula.slice(0, pos) + ref + editFormula.slice(pos);
    setEditFormula(next);
    cursorPos.current = pos + ref.length;
    setTimeout(() => textareaRef.current?.focus(), 0);
  }

  function insertOp(op: string) {
    const mapped = op === "−" ? " - " : op === "×" ? " * " : op === "÷" ? " / " : ` ${op} `;
    const pos = cursorPos.current;
    const next = editFormula.slice(0, pos) + mapped + editFormula.slice(pos);
    setEditFormula(next);
    cursorPos.current = pos + mapped.length;
    setTimeout(() => textareaRef.current?.focus(), 0);
  }

  useEffect(() => {
    if (!showConfig) return;
    function handleMouse(e: MouseEvent) {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || popupRef.current?.contains(t)) return;
      setShowConfig(false);
    }
    function handleScroll(e: Event) {
      if (popupRef.current?.contains(e.target as Node)) return;
      setShowConfig(false);
    }
    document.addEventListener("mousedown", handleMouse);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("mousedown", handleMouse);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [showConfig]);

  const popup = showConfig
    ? createPortal(
        <div ref={popupRef} className="formula-config-popup" style={menuStyle} onMouseDown={(e) => e.stopPropagation()}>
          <div className="formula-config-title">Thiết lập công thức</div>
          <label className="formula-config-label">Tên dòng</label>
          <input type="text" className="formula-config-input" value={editLabel} onChange={(e) => setEditLabel(e.target.value)} />
          <label className="formula-config-label">Công thức</label>
          <textarea
            ref={textareaRef}
            className="formula-config-textarea"
            value={editFormula}
            onChange={(e) => { setEditFormula(e.target.value); cursorPos.current = e.target.selectionStart; }}
            onKeyUp={(e) => { cursorPos.current = (e.target as HTMLTextAreaElement).selectionStart; }}
            onClick={(e) => { cursorPos.current = (e.target as HTMLTextAreaElement).selectionStart; }}
            rows={3}
            placeholder="Vi du: {Tong thu} - {Tong chi}"
          />
          {otherRows.length > 0 && (
            <>
              <label className="formula-config-label">Chen tham chieu</label>
              <div className="formula-ref-list">
                {otherRows.map((r) => {
                  const name = r.rowType === "data" ? (r.listItemName || r.listItemId) : (r as SumRow).label;
                  return (
                    <button key={r.id} className="formula-ref-btn" onClick={() => insertRef(name)} title={`{${name}}`}>
                      {name || "(chua dat ten)"}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <div className="formula-ops">
            {["+", "−", "×", "÷", "(", ")"].map((op) => (
              <button key={op} className="formula-op-btn" onClick={() => insertOp(op)}>{op}</button>
            ))}
          </div>
          <div className="formula-config-actions">
            <button className="btn btn-secondary" onClick={() => setShowConfig(false)}>Hủy</button>
            <button className="btn btn-primary" onClick={saveConfig}>Lưu</button>
          </div>
        </div>,
        document.body,
      )
    : null;

  return (
    <tr
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }}
      className="forecast-formula-row"
    >
      <td className="forecast-col-gutter">{rowNumber}</td>
      <td className="forecast-col-label">
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {canEdit && <span className="drag-handle" {...attributes} {...listeners}>⠿</span>}
          <span className="formula-sigma">f</span>
          <span className="forecast-formula-label">{row.label || "(cong thuc)"}</span>
          <div className="flow-type-toggle">
            <button
              type="button"
              className={`flow-type-btn${row.flowType === "thu" ? " active-thu" : ""}`}
              onClick={() => onUpdate({ flowType: row.flowType === "thu" ? null : "thu" })}
              title="Đánh dấu dòng này là Thu"
              disabled={!canEdit}
            >Thu</button>
            <button
              type="button"
              className={`flow-type-btn${row.flowType === "chi" ? " active-chi" : ""}`}
              onClick={() => onUpdate({ flowType: row.flowType === "chi" ? null : "chi" })}
              title="Đánh dấu dòng này là Chi"
              disabled={!canEdit}
            >Chi</button>
          </div>
          {canEdit && (
            <button ref={btnRef} type="button" className="forecast-config-btn" onClick={() => showConfig ? setShowConfig(false) : openConfig()} title="Chinh sua cong thuc">✎</button>
          )}
          {popup}
        </div>
      </td>
      {periods.map(({ year, month }) => {
        const pk = year * 100 + month;
        const { kh, tt } = amounts[pk] ?? { kh: 0, tt: 0 };
        const cl = tt - kh;
        return (
          <Fragment key={pk}>
            <td className="forecast-cell-kh forecast-cell-formula">{kh ? fmt(kh) : ""}</td>
            <td className="forecast-cell-tt forecast-cell-formula">{tt ? fmt(tt) : ""}</td>
            <td className={`forecast-cell-cl forecast-cell-formula${cl > 0 ? " forecast-variance-pos" : cl < 0 ? " forecast-variance-neg" : ""}`}>{fmtVariance(cl)}</td>
            <td className={`forecast-cell-pct forecast-cell-formula${cl > 0 ? " forecast-variance-pos" : cl < 0 ? " forecast-variance-neg" : ""}`}>{fmtPct(tt, kh)}</td>
          </Fragment>
        );
      })}
      <td className="forecast-col-action">
        {canEdit && (
          <button type="button" className="forecast-remove-btn" onClick={onRemove} title="Xoa dong">✕</button>
        )}
      </td>
    </tr>
  );
}
