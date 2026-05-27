import React, { Fragment, useEffect, useRef, useState } from "react";
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useQuery } from "@tanstack/react-query";
import { GripVertical, Settings, Trash2 } from "lucide-react";

import type { DataRow, FinancialPlanWithRowsOut, FinancialRow, FlowType, FormulaRow, HeaderRow } from "../../types/financial";
import { deletePlan, fetchPlan, fetchPlans, savePlan } from "./api";
import { RowConfigPanel } from "./components/RowConfigPanel";

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

function serverToRows(data: FinancialPlanWithRowsOut): FinancialRow[] {
  return data.rows.map((r) => {
    const fmt = r.row_format ?? undefined;
    if (r.row_type === "header") {
      return { id: r.id, rowType: "header", sortOrder: r.sort_order, name: r.name, format: fmt, flowType: r.flow_type ?? null } satisfies HeaderRow;
    }
    if (r.row_type === "data") {
      const plan: Record<number, number> = {};
      const actual: Record<number, number> = {};
      for (const [k, v] of Object.entries(r.plan ?? {})) plan[Number(k)] = parseFloat(v) || 0;
      for (const [k, v] of Object.entries(r.actual ?? {})) actual[Number(k)] = parseFloat(v) || 0;
      return { id: r.id, rowType: "data", sortOrder: r.sort_order, name: r.name, accountConfig: r.account_config ?? [], plan, actual, format: fmt, flowType: r.flow_type ?? null, costType: r.cost_type ?? null } satisfies DataRow;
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

// ── Sortable table row ────────────────────────────────────────────────────────

type RowProps = {
  row: FinancialRow;
  editCell: { rowId: string; month: number } | null;
  onStartEdit: (rowId: string, month: number) => void;
  onCommitEdit: (rowId: string, month: number, value: string) => void;
  onDelete: (id: string) => void;
  onConfig: (id: string) => void;
  onFlowTypeChange: (rowId: string, value: FlowType | null) => void;
};

function SortableRow({ row, editCell, onStartEdit, onCommitEdit, onDelete, onConfig, onFlowTypeChange }: RowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: row.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 };
  const editInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editCell?.rowId === row.id && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editCell, row.id]);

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
        <td className="pl-cell pl-cell--name">
          <span className="pl-drag" {...attributes} {...listeners}><GripVertical size={14} /></span>
          <span className="pl-row-name pl-row-name--header">{row.name || "(tiêu đề)"}</span>
          <div className="pl-row-actions">
            <button className="pl-icon-btn" onClick={() => onConfig(row.id)} title="Cấu hình"><Settings size={13} /></button>
            <button className="pl-icon-btn pl-icon-btn--del" onClick={() => onDelete(row.id)} title="Xóa"><Trash2 size={13} /></button>
          </div>
        </td>
        {MONTHS.map((m) => (
          <td key={m} colSpan={4} className="pl-cell pl-cell--header-span" />
        ))}
      </tr>
    );
  }

  if (row.rowType === "data") {
    return (
      <tr ref={setNodeRef} style={trStyle} className="pl-row">
        <td className="pl-cell pl-cell--name">
          <span className="pl-drag" {...attributes} {...listeners}><GripVertical size={14} /></span>
          <span className="pl-row-name">{row.name || "(chưa đặt tên)"}</span>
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
        {MONTHS.map((m) => {
          const kh = row.plan[m] ?? 0;
          const tt = row.actual[m] ?? 0;
          const isEditing = editCell?.rowId === row.id && editCell.month === m;
          return (
            <Fragment key={m}>
              <td className="pl-cell pl-cell--kh" onClick={() => onStartEdit(row.id, m)}>
                {isEditing ? (
                  <input
                    ref={editInputRef}
                    className="pl-cell-input"
                    defaultValue={kh || ""}
                    onBlur={(e) => onCommitEdit(row.id, m, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") onCommitEdit(row.id, m, e.currentTarget.value);
                      if (e.key === "Escape") onCommitEdit(row.id, m, String(kh));
                    }}
                  />
                ) : (
                  <span className="pl-kh-val">{fmt(kh)}</span>
                )}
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
      {MONTHS.map((m) => {
        const kh = row.plan[m] ?? 0;
        const tt = row.actual[m] ?? 0;
        return (
          <Fragment key={m}>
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
  year: number;
  tenantId?: string;
  onPlanChange?: (planId: string | null) => void;
};

export function PLForecastTab({ year, tenantId, onPlanChange }: Props) {
  const [rows, setRows] = useState<FinancialRow[]>([]);
  const [planId, setPlanId] = useState<string | null>(null);
  const [taxRate, setTaxRate] = useState(20);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [configRowId, setConfigRowId] = useState<string | null>(null);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [editCell, setEditCell] = useState<{ rowId: string; month: number } | null>(null);

  const plansQuery = useQuery({
    queryKey: ["financial-plans", tenantId],
    queryFn: () => fetchPlans(tenantId),
  });

  const planForYear = (plansQuery.data ?? []).find((p) => p.year === year) ?? null;

  const planQuery = useQuery({
    queryKey: ["financial-plan", planForYear?.id, tenantId],
    queryFn: () => fetchPlan(planForYear!.id, tenantId),
    enabled: planForYear !== null,
  });

  useEffect(() => {
    if (planQuery.data) {
      const id = planQuery.data.id;
      setPlanId(id);
      onPlanChange?.(id);
      setTaxRate(parseFloat(planQuery.data.tax_rate) || 20);
      setRows(serverToRows(planQuery.data));
      setDirty(false);
    } else if (!planForYear) {
      setPlanId(null);
      onPlanChange?.(null);
      setRows([]);
      setDirty(false);
    }
  }, [planQuery.data, planForYear]);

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
      newRow = { id, rowType: "data", sortOrder: rows.length, name: "Chỉ tiêu mới", accountConfig: [], plan: {}, actual: {} } satisfies DataRow;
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

  function startEdit(rowId: string, month: number) {
    setEditCell({ rowId, month });
  }

  function commitEdit(rowId: string, month: number, value: string) {
    const num = parseFloat(value.replace(/[^\d.-]/g, "")) || 0;
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId || r.rowType !== "data") return r;
        return { ...r, plan: { ...r.plan, [month]: num } };
      }),
    );
    setEditCell(null);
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
      const payload = {
        year,
        tax_rate: taxRate,
        rows: rows.map((r, i) => {
          if (r.rowType === "header") return { id: r.id, row_type: "header" as const, sort_order: i, name: r.name, row_format: r.format, flow_type: r.flowType ?? null };
          if (r.rowType === "data") return { id: r.id, row_type: "data" as const, sort_order: i, name: r.name, account_config: r.accountConfig, plan: r.plan, row_format: r.format, flow_type: r.flowType ?? null, cost_type: r.costType ?? null };
          return { id: r.id, row_type: "formula" as const, sort_order: i, name: r.name, formula: r.formula, row_format: r.format, flow_type: r.flowType ?? null };
        }),
      };
      const saved = await savePlan(payload, tenantId);
      setPlanId(saved.id);
      onPlanChange?.(saved.id);
      setRows(serverToRows(saved));
      setDirty(false);
    } catch (e: unknown) {
      setError((e as Error)?.message ?? "Lưu thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!planId) return;
    if (!confirm(`Xóa toàn bộ kế hoạch năm ${year}?`)) return;
    try {
      await deletePlan(planId, tenantId);
      setPlanId(null);
      setRows([]);
      setDirty(false);
    } catch (e: unknown) {
      setError((e as Error)?.message ?? "Xóa thất bại");
    }
  }

  const configRow = configRowId ? rows.find((r) => r.id === configRowId) ?? null : null;

  const loading = plansQuery.isLoading || planQuery.isLoading;
  if (loading) return <div className="loading">Đang tải...</div>;

  return (
    <div className="pl-tab">
      {/* Toolbar */}
      <div className="pl-toolbar">
        <div className="pl-toolbar-left">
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
          <label className="pl-tax-label">
            Thuế TNDN:
            <input
              className="pl-tax-input"
              type="number"
              value={taxRate}
              min={0}
              max={100}
              onChange={(e) => { setTaxRate(Number(e.target.value)); setDirty(true); }}
            />
            %
          </label>
        </div>
        <div className="pl-toolbar-right">
          {error && <span className="pl-error-inline">{error}</span>}
          {planId && (
            <button className="pl-btn pl-btn--danger" onClick={handleDelete}>Xóa kế hoạch</button>
          )}
          <button
            className="pl-btn pl-btn--primary"
            onClick={handleSave}
            disabled={!dirty || saving}
          >
            {saving ? "Đang lưu..." : "Lưu"}
          </button>
        </div>
      </div>

      {/* Table */}
      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <div className="pl-table-wrap">
          <table className="pl-table">
            <thead>
              <tr>
                <th className="pl-th pl-th--name" rowSpan={2}>Chỉ tiêu</th>
                {MONTHS.map((m) => (
                  <th key={m} className="pl-th pl-th--month" colSpan={4}>T{m}</th>
                ))}
              </tr>
              <tr>
                {MONTHS.map((m) =>
                  (["KH", "TT", "CL", "%"] as const).map((col) => (
                    <th key={`${m}-${col}`} className={`pl-th pl-th--sub pl-th--${col.toLowerCase()}`}>{col}</th>
                  ))
                )}
              </tr>
            </thead>
            <SortableContext items={rows.map((r) => r.id)} strategy={verticalListSortingStrategy}>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td className="pl-empty" colSpan={1 + 12 * 4}>
                      Chưa có hàng nào — nhấn "Thêm hàng" để bắt đầu
                    </td>
                  </tr>
                )}
                {rows.map((row) => (
                  <SortableRow
                    key={row.id}
                    row={row}
                    editCell={editCell}
                    onStartEdit={startEdit}
                    onCommitEdit={commitEdit}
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
