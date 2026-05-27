import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import type { DataRow, ForecastPlanOut, ForecastRow, ListItemInfo, SumRow } from "../../types/forecast";
import {
  deleteForecastPlan,
  fetchForecastPlan,
  fetchListItems,
  saveForecastPlan,
} from "./api";
import { ListItemDropdown } from "./ListItemDropdown";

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

export function computeSumAmounts(
  rows: ForecastRow[],
  sumRow: SumRow,
  periodKey: number,
): { kh: number; tt: number } {
  const sumIdx = rows.findIndex((r) => r.id === sumRow.id);
  let prevSumIdx = -1;
  for (let i = sumIdx - 1; i >= 0; i--) {
    if (rows[i].rowType === "sum") { prevSumIdx = i; break; }
  }
  const rangeRows = rows
    .slice(prevSumIdx + 1, sumIdx)
    .filter((r): r is DataRow => r.rowType === "data")
    .filter((r) => !sumRow.excludedRowIds.includes(r.id));
  const kh = rangeRows.reduce((s, r) => s + (r.amounts[periodKey] ?? 0), 0);
  const tt = rangeRows.reduce((s, r) => s + (r.actuals[periodKey] ?? 0), 0);
  return { kh, tt };
}

export function serverToRows(data: ForecastPlanOut): ForecastRow[] {
  return data.rows.map((r) => {
    if (r.row_type === "data") {
      const amounts: Record<number, number> = {};
      for (const [k, v] of Object.entries(r.amounts ?? {})) amounts[Number(k)] = parseFloat(String(v)) || 0;
      const actuals: Record<number, number> = {};
      for (const [k, v] of Object.entries(r.actuals ?? {})) actuals[Number(k)] = parseFloat(String(v)) || 0;
      return {
        id: r.id,
        rowType: "data" as const,
        sortOrder: r.sort_order,
        listItemId: r.list_item_id,
        listItemName: r.list_item_name,
        amounts,
        actuals,
      } satisfies DataRow;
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
  const [rows, setRows] = useState<ForecastRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  function setAmount(rowId: string, periodKey: number, value: string) {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId || r.rowType !== "data") return r;
        return { ...r, amounts: { ...r.amounts, [periodKey]: parseMoney(value) } };
      }),
    );
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const payload = {
        start_year: startYear,
        start_month: startMonth,
        end_year: endYear,
        end_month: endMonth,
        rows: rows.map((r, i) => {
          if (r.rowType === "data") {
            return {
              id: r.id,
              row_type: "data" as const,
              sort_order: i,
              list_item_id: r.listItemId,
              list_item_name: r.listItemName,
              amounts: r.amounts,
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

  return (
    <div className="forecast-plan">
      {listItemsQuery.isError && (
        <div className="error-msg">Không tải được danh sách mã thống kê: {String((listItemsQuery.error as any)?.message)}</div>
      )}
      {/* Toolbar */}
      <div className="forecast-toolbar">
        <button className="btn btn-outline" onClick={addDataRow}>
          + Thêm dòng
        </button>
        {/* debug: remove after verify */}
        <span style={{ fontSize: 11, color: "#888" }}>
          {listItemsQuery.isLoading && "⏳ Đang tải mã TK..."}
          {listItemsQuery.isError && `❌ Lỗi: ${(listItemsQuery.error as any)?.message}`}
          {listItemsQuery.isSuccess && `✅ ${listItems.length} mã TK`}
        </span>
        <button className="btn btn-outline btn-outline-purple" onClick={addSumRow}>
          + Thêm dòng SUM
        </button>
        <div style={{ flex: 1 }} />
        <button className="btn btn-outline" onClick={() => qc.invalidateQueries({ queryKey: ["forecast-plan", startYear, startMonth, endYear, endMonth, tenantId] })}>
          Làm mới
        </button>
        <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
          {saving ? "Đang lưu..." : "Lưu kế hoạch"}
        </button>
        <button className="btn btn-danger" onClick={handleDelete} disabled={deleting}>
          Xóa dữ liệu
        </button>
      </div>

      {error && <div className="error-msg" style={{ marginBottom: 8 }}>{error}</div>}

      {/* Table */}
      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <SortableContext items={rows.map((r) => r.id)} strategy={verticalListSortingStrategy}>
      <div className="forecast-table-wrap">
        <table className="forecast-table">
          <thead>
            <tr>
              <th className="forecast-col-label" rowSpan={2}>Danh mục</th>
              {periods.map(({ year, month }) => (
                <th key={year * 100 + month} colSpan={4} className="forecast-col-month">
                  {periodLabel(year, month)}
                </th>
              ))}
              <th rowSpan={2} className="forecast-col-action"></th>
            </tr>
            <tr>
              {periods.map(({ year, month }) => (
                <Fragment key={year * 100 + month}>
                  <th className="forecast-col-sub">KH</th>
                  <th className="forecast-col-sub">TT</th>
                  <th className="forecast-col-sub">CL</th>
                  <th className="forecast-col-sub forecast-col-sub-pct">%</th>
                </Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={2 + periods.length * 4} style={{ textAlign: "center", padding: 24, color: "#888" }}>
                  Chưa có dòng nào. Bấm "+ Thêm dòng" để bắt đầu.
                </td>
              </tr>
            )}
            {rows.map((row) => {
              if (row.rowType === "data") {
                return (
                  <DataRowComp
                    key={row.id}
                    row={row}
                    periods={periods}
                    listItems={listItems}
                    onChangeItem={(id, name) =>
                      updateDataRow(row.id, { listItemId: id, listItemName: name })
                    }
                    onChangeAmount={(periodKey, val) => setAmount(row.id, periodKey, val)}
                    onRemove={() => removeRow(row.id)}
                  />
                );
              } else {
                const sums = Object.fromEntries(
                  periods.map(({ year, month }) => {
                    const pk = year * 100 + month;
                    return [pk, computeSumAmounts(rows, row, pk)];
                  }),
                );
                return (
                  <SumRowComp
                    key={row.id}
                    row={row}
                    periods={periods}
                    sums={sums}
                    dataRows={rows.filter((r): r is DataRow => r.rowType === "data")}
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
  periods: Period[];
  listItems: ListItemInfo[];
  onChangeItem: (id: string, name: string) => void;
  onChangeAmount: (periodKey: number, val: string) => void;
  onRemove: () => void;
};

function DataRowComp({ row, periods, listItems, onChangeItem, onChangeAmount, onRemove }: DataRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: row.id });
  return (
    <tr
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }}
      className="forecast-data-row"
    >
      <td className="forecast-col-label">
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <span className="drag-handle" {...attributes} {...listeners}>⠿</span>
          <ListItemDropdown value={row.listItemId} items={listItems} onChange={onChangeItem} />
        </div>
      </td>
      {periods.map(({ year, month }) => {
        const pk = year * 100 + month;
        const kh = row.amounts[pk] ?? 0;
        const tt = row.actuals[pk] ?? 0;
        const cl = tt - kh;
        return (
          <Fragment key={pk}>
            <td className="forecast-cell-kh">
              <input
                type="text"
                className="forecast-amount-input"
                value={kh ? fmt(kh) : ""}
                size={Math.max(5, (kh ? fmt(kh) : "").length + 1)}
                onChange={(e) => onChangeAmount(pk, e.target.value)}
                onFocus={(e) => e.target.select()}
                placeholder="0"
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
        <button type="button" className="forecast-remove-btn" onClick={onRemove} title="Xóa dòng">
          ✕
        </button>
      </td>
    </tr>
  );
}

type SumRowProps = {
  row: SumRow;
  periods: Period[];
  sums: Record<number, { kh: number; tt: number }>;
  dataRows: DataRow[];
  onLabelChange: (label: string) => void;
  onFlowTypeChange: (ft: "thu" | "chi" | null) => void;
  onToggleExclude: (rowId: string) => void;
  onRemove: () => void;
};

function SumRowComp({ row, periods, sums, dataRows, onLabelChange, onFlowTypeChange, onToggleExclude, onRemove }: SumRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: row.id });
  const [showConfig, setShowConfig] = useState(false);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});
  const btnRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  function openConfig() {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    setMenuStyle({ position: "fixed", top: rect.bottom + 4, left: rect.left, zIndex: 9999 });
    setShowConfig(true);
  }

  useEffect(() => {
    if (!showConfig) return;
    function handleMouse(e: MouseEvent) {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || popupRef.current?.contains(t)) return;
      setShowConfig(false);
    }
    function handleScroll() { setShowConfig(false); }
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
          {dataRows.length === 0 ? (
            <div style={{ color: "#888", fontSize: 12 }}>Không có dòng dữ liệu</div>
          ) : (
            dataRows.map((dr) => (
              <label key={dr.id} className="sum-config-item">
                <input
                  type="checkbox"
                  checked={!row.excludedRowIds.includes(dr.id)}
                  onChange={() => onToggleExclude(dr.id)}
                />
                <span>{dr.listItemName || dr.listItemId || "(chưa chọn)"}</span>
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
      <td className="forecast-col-label">
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span className="drag-handle" {...attributes} {...listeners}>⠿</span>
          <span className="sum-sigma">Σ</span>
          <input
            type="text"
            className="forecast-label-input"
            value={row.label}
            onChange={(e) => onLabelChange(e.target.value)}
          />
          <div className="flow-type-toggle">
            <button
              type="button"
              className={`flow-type-btn${row.flowType === "thu" ? " active-thu" : ""}`}
              onClick={() => onFlowTypeChange(row.flowType === "thu" ? null : "thu")}
              title="Đánh dấu là Thu"
            >Thu</button>
            <button
              type="button"
              className={`flow-type-btn${row.flowType === "chi" ? " active-chi" : ""}`}
              onClick={() => onFlowTypeChange(row.flowType === "chi" ? null : "chi")}
              title="Đánh dấu là Chi"
            >Chi</button>
          </div>
          <button
            ref={btnRef}
            type="button"
            className="forecast-config-btn"
            onClick={() => showConfig ? setShowConfig(false) : openConfig()}
            title="Cấu hình dòng SUM"
          >
            ⚙
          </button>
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
        <button type="button" className="forecast-remove-btn" onClick={onRemove} title="Xóa dòng">
          ✕
        </button>
      </td>
    </tr>
  );
}
