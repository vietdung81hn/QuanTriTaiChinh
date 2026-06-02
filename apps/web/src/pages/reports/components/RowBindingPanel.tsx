import type { CSSProperties } from "react";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";

import { AdvancedConditionBuilder, defaultAdvancedCondition } from "./AdvancedConditionBuilder";
import { BasicParamForm } from "./BasicParamForm";
import { FormulaRowEditor } from "./FormulaRowEditor";
import type { GridRowBinding, GridRowDef, GridRowKind, HandlerSpecOut } from "../reportTypes";

export const ROW_KIND_OPTIONS: { value: GridRowKind; label: string }[] = [
  { value: "group", label: "Nhóm" },
  { value: "bound", label: "Lấy dữ liệu" },
  { value: "manual", label: "Điền tay" },
  { value: "formula", label: "Công thức" },
];

type Props = {
  row: GridRowDef;
  idx: number;
  total: number;
  rows: GridRowDef[];
  handlers: HandlerSpecOut[];
  tenantId?: string;
  onChange: (row: GridRowDef) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
};

const PANEL: CSSProperties = {
  border: "1px solid #dbe3ec",
  borderRadius: 6,
  padding: 12,
  marginBottom: 8,
  background: "#fafafa",
};

const ROW: CSSProperties = {
  display: "flex",
  gap: 8,
  alignItems: "center",
  flexWrap: "wrap",
};

const SMALL_INPUT: CSSProperties = {
  padding: "2px 6px",
  fontSize: 12,
  border: "1px solid #cfd8e3",
  borderRadius: 4,
};

const ICON_BUTTON: CSSProperties = {
  width: 28,
  height: 28,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  border: "1px solid #d0dae4",
  borderRadius: 5,
  background: "#fff",
  cursor: "pointer",
};

const KIND_COLORS: Record<GridRowKind, { background: string; color: string }> = {
  bound: { background: "#dbeafe", color: "#1d4ed8" },
  formula: { background: "#fef9c3", color: "#854d0e" },
  group: { background: "#f3e8ff", color: "#7e22ce" },
  manual: { background: "#dcfce7", color: "#166534" },
};

function rowForKind(row: GridRowDef, kind: GridRowKind): GridRowDef {
  const next: GridRowDef = { key: row.key, kind, label: row.label };
  if (kind === "bound") {
    next.binding = row.binding ?? { handler_key: "", mode: "basic", params: {} };
  }
  if (kind === "formula") {
    next.formula = row.formula ?? "";
  }
  return next;
}

function defaultParams(spec: HandlerSpecOut | undefined): Record<string, string> {
  const params: Record<string, string> = {};
  if (!spec) return params;
  for (const ps of spec.param_specs) {
    params[ps.key] = ps.default != null ? String(ps.default) : "";
  }
  return params;
}

function defaultBinding(spec: HandlerSpecOut | undefined, mode: "basic" | "advanced"): GridRowBinding {
  const handlerKey = spec?.key ?? "";
  if (mode === "advanced") {
    return {
      handler_key: handlerKey,
      mode: "advanced",
      conditions: spec
        ? defaultAdvancedCondition(spec)
        : { op: "AND", aggregate: "SUM", measure_column: "", conditions: [] },
    };
  }
  return { handler_key: handlerKey, mode: "basic", params: defaultParams(spec) };
}

export function RowBindingPanel({
  row,
  idx,
  total,
  rows,
  handlers,
  tenantId,
  onChange,
  onMoveUp,
  onMoveDown,
  onRemove,
}: Props) {
  const handlerSpec = row.binding
    ? handlers.find((h) => h.key === row.binding!.handler_key)
    : undefined;
  const kindLabel = ROW_KIND_OPTIONS.find((k) => k.value === row.kind)?.label ?? row.kind;
  const kindColor = KIND_COLORS[row.kind];

  function patch(patchRow: Partial<GridRowDef>) {
    onChange({ ...row, ...patchRow });
  }

  function setHandlerKey(handlerKey: string) {
    const spec = handlers.find((h) => h.key === handlerKey);
    const mode = row.binding?.mode ?? "basic";
    onChange({
      ...row,
      binding: defaultBinding(spec, mode),
    });
  }

  function setParam(paramKey: string, value: string) {
    if (!row.binding || row.binding.mode !== "basic") return;
    onChange({
      ...row,
      binding: {
        ...row.binding,
        params: { ...row.binding.params, [paramKey]: value },
      },
    });
  }

  function setMode(mode: "basic" | "advanced") {
    const spec = handlers.find((h) => h.key === row.binding?.handler_key);
    onChange({ ...row, binding: defaultBinding(spec, mode) });
  }

  return (
    <div style={PANEL}>
      <div style={ROW}>
        <span
          style={{
            minWidth: 72,
            padding: "2px 8px",
            borderRadius: 4,
            background: kindColor.background,
            color: kindColor.color,
            fontSize: 11,
            fontWeight: 600,
            textAlign: "center",
          }}
        >
          {kindLabel}
        </span>

        <label style={{ display: "flex", gap: 4, alignItems: "center", fontSize: 12 }}>
          <span style={{ color: "#555", whiteSpace: "nowrap" }}>Loại:</span>
          <select
            className="filter-select"
            style={{ height: 28, fontSize: 12, padding: "0 8px" }}
            value={row.kind}
            onChange={(e) => onChange(rowForKind(row, e.target.value as GridRowKind))}
          >
            {ROW_KIND_OPTIONS.map((k) => (
              <option key={k.value} value={k.value}>{k.label}</option>
            ))}
          </select>
        </label>

        <label style={{ display: "flex", gap: 4, alignItems: "center", fontSize: 12 }}>
          <span style={{ color: "#555", whiteSpace: "nowrap" }}>Key:</span>
          <input
            style={{ ...SMALL_INPUT, width: 130 }}
            value={row.key}
            onChange={(e) => patch({ key: e.target.value })}
          />
        </label>

        <label style={{ display: "flex", gap: 4, alignItems: "center", flex: 1, fontSize: 12, minWidth: 160 }}>
          <span style={{ color: "#555", whiteSpace: "nowrap" }}>Nhãn:</span>
          <input
            style={{ ...SMALL_INPUT, flex: 1 }}
            value={row.label}
            onChange={(e) => patch({ label: e.target.value })}
            placeholder="Tên hiển thị"
          />
        </label>

        <div style={{ display: "flex", gap: 4, marginLeft: "auto" }}>
          <button type="button" style={ICON_BUTTON} onClick={onMoveUp} disabled={idx === 0} title="Lên">
            <ArrowUp size={14} />
          </button>
          <button type="button" style={ICON_BUTTON} onClick={onMoveDown} disabled={idx === total - 1} title="Xuống">
            <ArrowDown size={14} />
          </button>
          <button type="button" style={{ ...ICON_BUTTON, color: "#b42318" }} onClick={onRemove} title="Xóa dòng">
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {row.kind === "bound" && (
        <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid #e8e8e8" }}>
          <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8, fontSize: 12 }}>
            <span style={{ color: "#555", whiteSpace: "nowrap", minWidth: 90 }}>Nguồn dữ liệu:</span>
            <select
              className="filter-select"
              style={{ fontSize: 12, padding: "2px 8px" }}
              value={row.binding?.handler_key ?? ""}
              onChange={(e) => setHandlerKey(e.target.value)}
            >
              <option value="">- Chọn nguồn -</option>
              {handlers.map((h) => (
                <option key={h.key} value={h.key}>{h.name}</option>
              ))}
            </select>
          </label>
          {handlerSpec && row.binding && (
            <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8, fontSize: 12 }}>
              <span style={{ color: "#555", whiteSpace: "nowrap", minWidth: 90 }}>Kiểu bind:</span>
              <select
                className="filter-select"
                style={{ fontSize: 12, padding: "2px 8px" }}
                value={row.binding.mode}
                onChange={(e) => setMode(e.target.value as "basic" | "advanced")}
              >
                <option value="basic">Cơ bản</option>
                <option value="advanced">Điều kiện nâng cao</option>
              </select>
            </label>
          )}

          {handlerSpec && row.binding?.mode === "basic" && (
            <BasicParamForm
              paramSpecs={handlerSpec.param_specs}
              params={row.binding.params}
              tenantId={tenantId}
              onChange={setParam}
            />
          )}
          {handlerSpec && row.binding?.mode === "advanced" && (
            <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12 }}>
              <span style={{ color: "#555", whiteSpace: "nowrap", minWidth: 90 }}>Điều kiện:</span>
              <AdvancedConditionBuilder
                handler={handlerSpec}
                value={row.binding.conditions}
                onChange={(conditions) => onChange({
                  ...row,
                  binding: {
                    handler_key: row.binding!.handler_key,
                    mode: "advanced",
                    conditions,
                  },
                })}
              />
            </label>
          )}
        </div>
      )}

      {row.kind === "formula" && (
        <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid #e8e8e8" }}>
          <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12 }}>
            <span style={{ color: "#555", whiteSpace: "nowrap", minWidth: 90 }}>Công thức:</span>
            <FormulaRowEditor
              formula={row.formula ?? ""}
              rows={rows}
              currentIndex={idx}
              onChange={(formula) => patch({ formula })}
            />
          </label>
        </div>
      )}
    </div>
  );
}
