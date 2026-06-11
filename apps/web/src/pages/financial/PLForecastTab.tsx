import React, { Fragment, useEffect, useRef, useState } from "react";
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useQuery } from "@tanstack/react-query";
import { GripVertical, Settings, Trash2 } from "lucide-react";

import type { DataRow, FinancialPlanRangeOut, FinancialRow, FlowType, FormulaRow, HeaderRow } from "../../types/financial";
import { useCan } from "../../lib/CurrentUserContext";
import { deletePlan, fetchPlanRange, fetchPlans, savePlanRange } from "./api";
import { RowConfigPanel } from "./components/RowConfigPanel";
import { FormulaError, type FormulaErrorCode, colToLetter, evaluateFormula, isFormula } from "../forecast/formula";

/** Một mốc (năm, tháng) trong khoảng đang xem. */
export type Period = { year: number; month: number };

/** Khoá ô = year*100 + month (vd 202510) — phân biệt tháng giữa các năm. */
export const periodKey = (year: number, month: number) => year * 100 + month;

/** Liệt kê các (năm, tháng) trong khoảng từ→đến (chuẩn hoá nếu nhập ngược). */
export function buildPeriods(fromYear: number, fromMonth: number, toYear: number, toMonth: number): Period[] {
  if (fromYear * 12 + fromMonth > toYear * 12 + toMonth) {
    [fromYear, fromMonth, toYear, toMonth] = [toYear, toMonth, fromYear, fromMonth];
  }
  const out: Period[] = [];
  for (let y = fromYear; y <= toYear; y++) {
    const mStart = y === fromYear ? fromMonth : 1;
    const mEnd = y === toYear ? toMonth : 12;
    for (let m = mStart; m <= mEnd; m++) out.push({ year: y, month: m });
  }
  return out;
}

type CellResult = { value: number | null; error: string | null };

function buildEvaluator(rows: FinancialRow[], periods: Period[]) {
  const cache = new Map<string, CellResult>();
  const visiting = new Set<string>();

  function resolve(col: number, row: number): number | null {
    const res = evalCell(col, row);
    if (res.error) throw new FormulaError(res.error as FormulaErrorCode);
    return res.value;
  }

  function rawCompute(col: number, row: number): CellResult {
    const p = col >> 1;   // period index 0-based
    const sub = col & 1;  // 0=KH, 1=TT
    if (col < 0 || row < 0 || row >= rows.length || p >= periods.length) {
      throw new FormulaError("#REF");
    }
    const pk = periodKey(periods[p].year, periods[p].month);
    const r = rows[row];
    if (r.rowType === "data") {
      if (sub === 1) return { value: r.actual[pk] ?? null, error: null };
      const f = r.planFormulas[pk];
      if (isFormula(f)) return { value: evaluateFormula(f, resolve), error: null };
      return { value: pk in r.plan ? r.plan[pk] : null, error: null };
    }
    if (r.rowType === "formula") {
      return { value: (sub === 1 ? r.actual[pk] : r.plan[pk]) ?? null, error: null };
    }
    return { value: null, error: null };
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

function serverToRows(data: FinancialPlanRangeOut): FinancialRow[] {
  return data.rows.map((r) => {
    const fmt = r.row_format ?? undefined;
    if (r.row_type === "header") {
      return { id: r.id, rowType: "header", sortOrder: r.sort_order, name: r.name, format: fmt, flowType: r.flow_type ?? null } satisfies HeaderRow;
    }
    if (r.row_type === "data") {
      const plan: Record<number, number> = {};
      const actual: Record<number, number> = {};
      const planFormulas: Record<number, string> = {};
      for (const [k, v] of Object.entries(r.plan ?? {})) plan[Number(k)] = parseFloat(v) || 0;
      for (const [k, v] of Object.entries(r.actual ?? {})) actual[Number(k)] = parseFloat(v) || 0;
      for (const [k, v] of Object.entries(r.plan_formulas ?? {})) planFormulas[Number(k)] = String(v);
      return { id: r.id, rowType: "data", sortOrder: r.sort_order, name: r.name, accountConfig: r.account_config ?? [], plan, actual, planFormulas, format: fmt, flowType: r.flow_type ?? null, costType: r.cost_type ?? null } satisfies DataRow;
    }
    const plan: Record<number, number> = {};
    const actual: Record<number, number> = {};
    for (const [k, v] of Object.entries(r.plan ?? {})) plan[Number(k)] = parseFloat(v) || 0;
    for (const [k, v] of Object.entries(r.actual ?? {})) actual[Number(k)] = parseFloat(v) || 0;
    return { id: r.id, rowType: "formula", sortOrder: r.sort_order, name: r.name, formula: r.formula, plan, actual, format: fmt, flowType: r.flow_type ?? null } satisfies FormulaRow;
  });
}

function fmt(n: number | undefined): string {
  if (!n) return "";
  return n.toLocaleString("vi-VN", { maximumFractionDigits: 0 });
}

function fmtVariance(tt: number, kh: number): string {
  const cl = tt - kh;
  if (cl === 0 && kh === 0) return "";
  return (cl >= 0 ? "+" : "") + (cl).toLocaleString("vi-VN", { maximumFractionDigits: 0 });
}

function fmtPct(tt: number, kh: number): string {
  if (kh === 0) return "";
  const pct = ((tt - kh) / Math.abs(kh)) * 100;
  return (pct >= 0 ? "+" : "") + pct.toFixed(1) + "%";
}

function varianceClass(tt: number, kh: number): string {
  const cl = tt - kh;
  if (cl > 0) return "pl-pos";
  if (cl < 0) return "pl-neg";
  return "";
}

function parseMoney(s: string): number {
  // vi-VN format: "." là phân cách hàng nghìn, "," là phân cách thập phân.
  const cleaned = s.replace(/[^\d.,-]/g, "").replace(/\./g, "").replace(",", ".");
  return parseFloat(cleaned) || 0;
}

/** KH cell: focus shows editable formula/number, blur shows computed value or error. */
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
      className={`pl-cell-input${result.error ? " forecast-cell-error" : ""}${hasFormula ? " forecast-cell-has-formula" : ""}`}
      value={shown}
      readOnly={readOnly}
      title={hasFormula ? formula : undefined}
      onFocus={readOnly ? undefined : (e) => { setDraft(editText); setFocused(true); const t = e.currentTarget; setTimeout(() => t.select(), 0); }}
      onChange={readOnly ? undefined : (e) => setDraft(e.target.value)}
      onBlur={readOnly ? undefined : () => { setFocused(false); onCommit(draft); }}
      onKeyDown={readOnly ? undefined : (e) => { if (e.key === "Enter") { setFocused(false); onCommit(draft); (e.target as HTMLInputElement).blur(); } }}
      placeholder={readOnly ? "" : "0"}
    />
  );
}

// ── Sortable table row ────────────────────────────────────────────────────────

type RowProps = {
  row: FinancialRow;
  rowNumber: number;
  rowIndex: number;
  periods: Period[];
  evaluator: ReturnType<typeof buildEvaluator>;
  canEdit: boolean;
  onSetCell: (rowId: string, pk: number, text: string) => void;
  onDelete: (id: string) => void;
  onConfig: (id: string) => void;
  onFlowTypeChange: (rowId: string, value: FlowType | null) => void;
};

function SortableRow({ row, rowNumber, rowIndex, periods, evaluator, canEdit, onSetCell, onDelete, onConfig, onFlowTypeChange }: RowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: row.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 };

  const trStyle: React.CSSProperties = {
    ...style,
    ...(row.format?.bg_color ? { ["--pl-row-bg" as string]: row.format.bg_color } : {}),
    ...(row.format?.bold ? { fontWeight: 700 } : {}),
    ...(row.format?.font_size ? { fontSize: `${row.format.font_size}px` } : {}),
    ...(row.format?.text_align ? { ["--pl-text-align" as string]: row.format.text_align } : {}),
  };

  if (row.rowType === "header") {
    return (
      <tr ref={setNodeRef} style={trStyle} className="pl-row pl-row--header">
        <td className="pl-gutter">{rowNumber}</td>
        <td className="pl-cell pl-cell--name">
          {canEdit && <span className="pl-drag" {...attributes} {...listeners}><GripVertical size={14} /></span>}
          <span className="pl-row-name pl-row-name--header">{row.name || "(tiêu đề)"}</span>
          {canEdit && (
            <div className="pl-row-actions">
              <button className="pl-icon-btn" onClick={() => onConfig(row.id)} title="Cấu hình"><Settings size={13} /></button>
              <button className="pl-icon-btn pl-icon-btn--del" onClick={() => onDelete(row.id)} title="Xóa"><Trash2 size={13} /></button>
            </div>
          )}
        </td>
        <td colSpan={4} className="pl-cell pl-cell--header-span pl-cell--total pl-mstart" />
        {periods.map((_p, pi) => (
          <td key={pi} colSpan={4} className="pl-cell pl-cell--header-span pl-mstart" />
        ))}
      </tr>
    );
  }

  if (row.rowType === "data") {
    return (
      <tr ref={setNodeRef} style={trStyle} className="pl-row">
        <td className="pl-gutter">{rowNumber}</td>
        <td className="pl-cell pl-cell--name">
          {canEdit && <span className="pl-drag" {...attributes} {...listeners}><GripVertical size={14} /></span>}
          <span className="pl-row-name">{row.name || "(chưa đặt tên)"}</span>
          {canEdit && (
            <div className="pl-row-actions">
              <div className="flow-type-toggle">
                <button
                  type="button"
                  className={`flow-type-btn${row.flowType === "thu" ? " active-thu" : ""}`}
                  onClick={() => onFlowTypeChange(row.id, row.flowType === "thu" ? null : "thu")}
                  title="Đánh dấu là nguồn Thu"
                >Thu</button>
                <button
                  type="button"
                  className={`flow-type-btn${row.flowType === "chi" ? " active-chi" : ""}`}
                  onClick={() => onFlowTypeChange(row.id, row.flowType === "chi" ? null : "chi")}
                  title="Đánh dấu là nguồn Chi"
                >Chi</button>
              </div>
              <button className="pl-icon-btn" onClick={() => onConfig(row.id)} title="Cấu hình"><Settings size={13} /></button>
              <button className="pl-icon-btn pl-icon-btn--del" onClick={() => onDelete(row.id)} title="Xóa"><Trash2 size={13} /></button>
            </div>
          )}
        </td>
        {(() => {
          const totalKh = periods.reduce((s, _p, mi) => s + (evaluator.evalCell(mi * 2, rowIndex).value ?? 0), 0);
          const totalTt = periods.reduce((s, p) => s + (row.actual[periodKey(p.year, p.month)] ?? 0), 0);
          return (
            <>
              <td className="pl-cell pl-cell--kh pl-cell--readonly pl-cell--total">{fmt(totalKh)}</td>
              <td className="pl-cell pl-cell--tt pl-cell--total">{fmt(totalTt)}</td>
              <td className={`pl-cell pl-cell--cl pl-cell--total ${varianceClass(totalTt, totalKh)}`}>{fmtVariance(totalTt, totalKh)}</td>
              <td className={`pl-cell pl-cell--pct pl-cell--total ${varianceClass(totalTt, totalKh)}`}>{fmtPct(totalTt, totalKh)}</td>
            </>
          );
        })()}
        {periods.map((p, mi) => {
          const pk = periodKey(p.year, p.month);
          const result = evaluator.evalCell(mi * 2, rowIndex);
          const kh = result.value ?? 0;
          const tt = row.actual[pk] ?? 0;
          return (
            <Fragment key={pk}>
              <td className="pl-cell pl-cell--kh">
                <KhCell
                  formula={row.planFormulas[pk]}
                  amount={row.plan[pk] ?? 0}
                  result={result}
                  onCommit={(text) => onSetCell(row.id, pk, text)}
                  readOnly={!canEdit}
                />
              </td>
              <td className="pl-cell pl-cell--tt">{fmt(tt)}</td>
              <td className={`pl-cell pl-cell--cl ${varianceClass(tt, kh)}`}>{fmtVariance(tt, kh)}</td>
              <td className={`pl-cell pl-cell--pct ${varianceClass(tt, kh)}`}>{fmtPct(tt, kh)}</td>
            </Fragment>
          );
        })}
      </tr>
    );
  }

  // formula row
  return (
    <tr ref={setNodeRef} style={trStyle} className="pl-row pl-row--formula">
      <td className="pl-gutter">{rowNumber}</td>
      <td className="pl-cell pl-cell--name">
        <span className="pl-drag" {...attributes} {...listeners}><GripVertical size={14} /></span>
        <span className="pl-row-name pl-row-name--formula">{row.name || "(công thức)"}</span>
        <div className="pl-row-actions">
          <div className="flow-type-toggle">
            <button
              type="button"
              className={`flow-type-btn${row.flowType === "thu" ? " active-thu" : ""}`}
              onClick={() => onFlowTypeChange(row.id, row.flowType === "thu" ? null : "thu")}
              title="Đánh dấu là nguồn Thu"
            >Thu</button>
            <button
              type="button"
              className={`flow-type-btn${row.flowType === "chi" ? " active-chi" : ""}`}
              onClick={() => onFlowTypeChange(row.id, row.flowType === "chi" ? null : "chi")}
              title="Đánh dấu là nguồn Chi"
            >Chi</button>
          </div>
          <button className="pl-icon-btn" onClick={() => onConfig(row.id)} title="Cấu hình"><Settings size={13} /></button>
          <button className="pl-icon-btn pl-icon-btn--del" onClick={() => onDelete(row.id)} title="Xóa"><Trash2 size={13} /></button>
        </div>
      </td>
      {(() => {
        const totalKh = periods.reduce((s, p) => s + (row.plan[periodKey(p.year, p.month)] ?? 0), 0);
        const totalTt = periods.reduce((s, p) => s + (row.actual[periodKey(p.year, p.month)] ?? 0), 0);
        return (
          <>
            <td className="pl-cell pl-cell--kh pl-cell--readonly pl-cell--total">{fmt(totalKh)}</td>
            <td className="pl-cell pl-cell--tt pl-cell--total">{fmt(totalTt)}</td>
            <td className={`pl-cell pl-cell--cl pl-cell--total ${varianceClass(totalTt, totalKh)}`}>{fmtVariance(totalTt, totalKh)}</td>
            <td className={`pl-cell pl-cell--pct pl-cell--total ${varianceClass(totalTt, totalKh)}`}>{fmtPct(totalTt, totalKh)}</td>
          </>
        );
      })()}
      {periods.map((p) => {
        const pk = periodKey(p.year, p.month);
        const kh = row.plan[pk] ?? 0;
        const tt = row.actual[pk] ?? 0;
        return (
          <Fragment key={pk}>
            <td className="pl-cell pl-cell--kh pl-cell--readonly">{fmt(kh)}</td>
            <td className="pl-cell pl-cell--tt">{fmt(tt)}</td>
            <td className={`pl-cell pl-cell--cl ${varianceClass(tt, kh)}`}>{fmtVariance(tt, kh)}</td>
            <td className={`pl-cell pl-cell--pct ${varianceClass(tt, kh)}`}>{fmtPct(tt, kh)}</td>
          </Fragment>
        );
      })}
    </tr>
  );
}

// ── Main tab ─────────────────────────────────────────────────────────────────

type Props = {
  fromYear: number;
  fromMonth: number;
  toYear: number;
  toMonth: number;
  tenantId?: string;
};

export function PLForecastTab({ fromYear, fromMonth, toYear, toMonth, tenantId }: Props) {
  const canEdit = useCan("financial_analysis.edit");
  const [rows, setRows] = useState<FinancialRow[]>([]);
  const [taxRate, setTaxRate] = useState(20);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [configRowId, setConfigRowId] = useState<string | null>(null);
  const [addMenuOpen, setAddMenuOpen] = useState(false);

  const periods = buildPeriods(fromYear, fromMonth, toYear, toMonth);
  const multiYear = periods.length > 0 && periods[0].year !== periods[periods.length - 1].year;

  // Danh sách kế hoạch — chỉ dùng để bật nút "Xóa" cho kế hoạch năm bắt đầu.
  const plansQuery = useQuery({
    queryKey: ["financial-plans", tenantId],
    queryFn: () => fetchPlans(tenantId),
  });
  const planForFromYear = (plansQuery.data ?? []).find((p) => p.year === fromYear) ?? null;

  const planRangeQuery = useQuery({
    queryKey: ["financial-plan-range", fromYear, fromMonth, toYear, toMonth, tenantId],
    queryFn: () => fetchPlanRange(fromYear, fromMonth, toYear, toMonth, tenantId),
  });

  useEffect(() => {
    if (planRangeQuery.data) {
      setTaxRate(parseFloat(planRangeQuery.data.tax_rate) || 20);
      setRows(serverToRows(planRangeQuery.data));
      setDirty(false);
    }
  }, [planRangeQuery.data]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setRows((prev) => {
        const oldIdx = prev.findIndex((r) => r.id === active.id);
        const newIdx = prev.findIndex((r) => r.id === over.id);
        return arrayMove(prev, oldIdx, newIdx);
      });
      setDirty(true);
    }
  }

  function addRow(type: "header" | "data" | "formula") {
    const id = crypto.randomUUID();
    let newRow: FinancialRow;
    if (type === "header") {
      newRow = { id, rowType: "header", sortOrder: rows.length, name: "Tiêu đề mới" } satisfies HeaderRow;
    } else if (type === "data") {
      newRow = { id, rowType: "data", sortOrder: rows.length, name: "Chỉ tiêu mới", accountConfig: [], plan: {}, actual: {}, planFormulas: {} } satisfies DataRow;
    } else {
      newRow = { id, rowType: "formula", sortOrder: rows.length, name: "Công thức mới", formula: "", plan: {}, actual: {} } satisfies FormulaRow;
    }
    setRows((prev) => [...prev, newRow]);
    setDirty(true);
    setAddMenuOpen(false);
    setConfigRowId(id);
  }

  function deleteRow(id: string) {
    setRows((prev) => prev.filter((r) => r.id !== id));
    setDirty(true);
  }

  function setCell(rowId: string, pk: number, text: string) {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId || r.rowType !== "data") return r;
        const plan = { ...r.plan };
        const planFormulas = { ...r.planFormulas };
        const t = text.trim();
        if (isFormula(t)) {
          planFormulas[pk] = t;
        } else {
          delete planFormulas[pk];
          plan[pk] = parseMoney(text);
        }
        return { ...r, plan, planFormulas };
      }),
    );
    setDirty(true);
  }

  function applyRowConfig(updated: FinancialRow) {
    setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    setDirty(true);
  }

  function handleFlowTypeChange(rowId: string, value: FlowType | null) {
    setRows((prev) => prev.map((r) => r.id === rowId ? { ...r, flowType: value } : r));
    setDirty(true);
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const evaluator = buildEvaluator(rows, periods);
      const payload = {
        from_year: fromYear,
        from_month: fromMonth,
        to_year: toYear,
        to_month: toMonth,
        tax_rate: taxRate,
        rows: rows.map((r, i) => {
          if (r.rowType === "header") return { id: r.id, row_type: "header" as const, sort_order: i, name: r.name, row_format: r.format, flow_type: r.flowType ?? null };
          if (r.rowType === "data") {
            // Cache formula cell values so server receives computed numbers (keyed period_key).
            const plan: Record<number, number> = {};
            const plan_formulas: Record<number, string> = {};
            periods.forEach((p, pi) => {
              const pk = periodKey(p.year, p.month);
              const f = r.planFormulas[pk];
              if (isFormula(f)) {
                plan_formulas[pk] = f;
                plan[pk] = evaluator.evalCell(pi * 2, i).value ?? 0;
              } else if (r.plan[pk] !== undefined) {
                plan[pk] = r.plan[pk];
              }
            });
            return { id: r.id, row_type: "data" as const, sort_order: i, name: r.name, account_config: r.accountConfig, plan, plan_formulas, row_format: r.format, flow_type: r.flowType ?? null, cost_type: r.costType ?? null };
          }
          return { id: r.id, row_type: "formula" as const, sort_order: i, name: r.name, formula: r.formula, row_format: r.format, flow_type: r.flowType ?? null };
        }),
      };
      const saved = await savePlanRange(payload, tenantId);
      setRows(serverToRows(saved));
      setDirty(false);
      plansQuery.refetch();  // kế hoạch năm mới có thể vừa được tạo → cập nhật nút Xóa
    } catch (e: unknown) {
      setError((e as Error)?.message ?? "Lưu thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!planForFromYear) return;
    if (!confirm(`Xóa toàn bộ kế hoạch năm ${fromYear}?`)) return;
    try {
      await deletePlan(planForFromYear.id, tenantId);
      await planRangeQuery.refetch();
      await plansQuery.refetch();
      setDirty(false);
    } catch (e: unknown) {
      setError((e as Error)?.message ?? "Xóa thất bại");
    }
  }

  const evaluator = buildEvaluator(rows, periods);
  const configRow = configRowId ? rows.find((r) => r.id === configRowId) ?? null : null;

  const loading = planRangeQuery.isLoading;
  if (loading) return <div className="loading">Đang tải...</div>;

  return (
    <div className="pl-tab">
      {/* Toolbar */}
      <div className="pl-toolbar">
        <div className="pl-toolbar-left">
          {canEdit && (
            <div className="pl-add-menu-wrap">
              <button className="pl-btn pl-btn--outline" onClick={() => setAddMenuOpen((v) => !v)}>
                + Thêm hàng
              </button>
              {addMenuOpen && (
                <div className="pl-add-menu">
                  <button className="pl-add-menu-item" onClick={() => addRow("header")}>Tiêu đề nhóm</button>
                  <button className="pl-add-menu-item" onClick={() => addRow("data")}>Chỉ tiêu (theo TK)</button>
                  <button className="pl-add-menu-item" onClick={() => addRow("formula")}>Công thức (+-×÷)</button>
                </div>
              )}
            </div>
          )}
          <label className="pl-tax-label">
            Thuế TNDN:
            <input
              className="pl-tax-input"
              type="number"
              value={taxRate}
              min={0}
              max={100}
              readOnly={!canEdit}
              onChange={canEdit ? (e) => { setTaxRate(Number(e.target.value)); setDirty(true); } : undefined}
            />
            %
          </label>
        </div>
        <div className="pl-toolbar-right">
          {error && <span className="pl-error-inline">{error}</span>}
          {canEdit && planForFromYear && (
            <button className="pl-btn pl-btn--danger" onClick={handleDelete}>Xóa KH năm {fromYear}</button>
          )}
          {canEdit && (
            <button
              className="pl-btn pl-btn--primary"
              onClick={handleSave}
              disabled={!dirty || saving}
            >
              {saving ? "Đang lưu..." : "Lưu"}
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <div className="pl-table-wrap">
          <table className="pl-table">
            <thead>
              <tr>
                <th className="pl-gutter" rowSpan={3}>#</th>
                <th className="pl-th pl-th--name" rowSpan={3}>Chỉ tiêu</th>
                <th className="pl-th pl-th--month pl-th--total" colSpan={4}>Tổng kỳ</th>
                {periods.map((p, pi) => (
                  <th key={pi} className="pl-th pl-th--month" colSpan={4}>
                    {multiYear ? `T${p.month}/${String(p.year).slice(2)}` : `T${p.month}`}
                  </th>
                ))}
              </tr>
              <tr>
                {(["KH", "TT", "CL", "%"] as const).map((col) => (
                  <th key={`total-${col}`} className={`pl-th pl-th--sub pl-th--total pl-th--${col === "%" ? "pct" : col.toLowerCase()}`}>{col}</th>
                ))}
                {periods.map((p, pi) =>
                  (["KH", "TT", "CL", "%"] as const).map((col) => (
                    <th key={`${pi}-${col}`} className={`pl-th pl-th--sub pl-th--${col === "%" ? "pct" : col.toLowerCase()}`}>{col}</th>
                  ))
                )}
              </tr>
              <tr>
                <th className="pl-th forecast-col-letter pl-th--total pl-mstart"></th>
                <th className="pl-th forecast-col-letter pl-th--total"></th>
                <th className="pl-th forecast-col-letter pl-th--total"></th>
                <th className="pl-th forecast-col-letter pl-th--total"></th>
                {periods.map((_, mi) => (
                  <Fragment key={mi}>
                    <th className="pl-th forecast-col-letter pl-mstart">{colToLetter(mi * 2)}</th>
                    <th className="pl-th forecast-col-letter">{colToLetter(mi * 2 + 1)}</th>
                    <th className="pl-th forecast-col-letter"></th>
                    <th className="pl-th forecast-col-letter"></th>
                  </Fragment>
                ))}
              </tr>
            </thead>
            <SortableContext items={rows.map((r) => r.id)} strategy={verticalListSortingStrategy}>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td className="pl-empty" colSpan={2 + periods.length * 4}>
                      Chưa có hàng nào — nhấn "Thêm hàng" để bắt đầu
                    </td>
                  </tr>
                )}
                {rows.map((row, rowIdx) => (
                  <SortableRow
                    key={row.id}
                    row={row}
                    rowNumber={rowIdx + 1}
                    rowIndex={rowIdx}
                    periods={periods}
                    evaluator={evaluator}
                    canEdit={canEdit}
                    onSetCell={setCell}
                    onDelete={deleteRow}
                    onConfig={setConfigRowId}
                    onFlowTypeChange={handleFlowTypeChange}
                  />
                ))}
              </tbody>
            </SortableContext>
          </table>
        </div>
      </DndContext>

      {/* Row config panel */}
      {configRow && (
        <RowConfigPanel
          row={configRow}
          allRows={rows}
          year={fromYear}
          tenantId={tenantId}
          onClose={() => setConfigRowId(null)}
          onSave={applyRowConfig}
        />
      )}

      {/* Close add menu on outside click */}
      {addMenuOpen && (
        <div className="pl-add-overlay" onClick={() => setAddMenuOpen(false)} />
      )}
    </div>
  );
}
