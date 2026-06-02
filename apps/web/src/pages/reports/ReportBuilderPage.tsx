import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { useTenant } from "../../lib/TenantContext";
import { RowBindingPanel, ROW_KIND_OPTIONS } from "./components/RowBindingPanel";
import { createReport, getReportDefinition, listHandlers, updateReport } from "./api";
import type { GridRowDef, GridRowKind, HandlerSpecOut, ReportCreate } from "./reportTypes";

type FormState = {
  key: string;
  name: string;
  scope: "global" | "tenant";
  required_permission: string;
  rows: GridRowDef[];
};

let _rowSeq = Date.now();
function newKey() {
  return `row_${(_rowSeq++).toString(36)}`;
}

function defaultRow(kind: GridRowKind): GridRowDef {
  const row: GridRowDef = { key: newKey(), kind, label: "" };
  if (kind === "bound") row.binding = { handler_key: "", mode: "basic", params: {} };
  if (kind === "formula") row.formula = "";
  return row;
}

function buildParams(
  paramSpecs: HandlerSpecOut["param_specs"],
  rawParams: Record<string, string>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const ps of paramSpecs) {
    const raw = rawParams[ps.key] ?? "";
    out[ps.key] = ps.type === "list"
      ? raw.split(",").map((s) => s.trim()).filter(Boolean)
      : raw;
  }
  return out;
}

const FIELD: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 4 };
const LABEL: React.CSSProperties = { fontWeight: 500, fontSize: 13 };
const SECTION: React.CSSProperties = {
  border: "1px solid #e0e0e0",
  borderRadius: 6,
  padding: 16,
  marginBottom: 16,
  background: "#fff",
};

export function ReportBuilderPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const tenantId = useTenant();
  const isEdit = !!id;

  const [handlers, setHandlers] = useState<HandlerSpecOut[]>([]);
  const [form, setForm] = useState<FormState>({
    key: "",
    name: "",
    scope: "tenant",
    required_permission: "report_builder.view",
    rows: [],
  });
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listHandlers().then(setHandlers).catch(() => {});
  }, []);

  useEffect(() => {
    if (!isEdit || !id) return;
    getReportDefinition(id)
      .then((r) => {
        const grid = (r.definition as any)?.grid as { rows?: GridRowDef[] } | undefined;
        setForm({
          key: r.key,
          name: r.name,
          scope: (r.scope as "global" | "tenant") ?? "tenant",
          required_permission: r.required_permission,
          rows: (grid?.rows ?? []).map((row) => ({
            ...row,
            binding: serializeBinding(row),
          })),
        });
      })
      .catch(() => setError("Không tìm thấy mẫu báo cáo"))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  function serializeParams(params: Record<string, unknown>): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(params)) {
      out[k] = Array.isArray(v) ? v.join(", ") : String(v ?? "");
    }
    return out;
  }

  function serializeBinding(row: GridRowDef): GridRowDef["binding"] {
    if (!row.binding) return undefined;
    if (row.binding.mode === "advanced") return row.binding;
    return {
      handler_key: row.binding.handler_key,
      mode: "basic",
      params: serializeParams(row.binding.params),
    };
  }

  function setField<K extends keyof FormState>(k: K, v: FormState[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  function addRow(kind: GridRowKind) {
    setForm((f) => ({ ...f, rows: [...f.rows, defaultRow(kind)] }));
  }

  function replaceRow(idx: number, row: GridRowDef) {
    setForm((f) => {
      const rows = [...f.rows];
      rows[idx] = row;
      return { ...f, rows };
    });
  }

  function removeRow(idx: number) {
    setForm((f) => ({ ...f, rows: f.rows.filter((_, i) => i !== idx) }));
  }

  function moveRow(idx: number, dir: -1 | 1) {
    setForm((f) => {
      const rows = [...f.rows];
      const j = idx + dir;
      if (j < 0 || j >= rows.length) return f;
      [rows[idx], rows[j]] = [rows[j], rows[idx]];
      return { ...f, rows };
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const rows = form.rows.map((row) => {
      if (row.kind !== "bound" || !row.binding || row.binding.mode !== "basic") return row;
      const spec = handlers.find((h) => h.key === row.binding!.handler_key);
      const params = spec ? buildParams(spec.param_specs, row.binding.params) : row.binding.params;
      return { ...row, binding: { ...row.binding, params } };
    });

    const definition = {
      datasets: {},
      filters: {},
      visuals: {},
      layout: {},
      report_type: "plan_table",
      grid: { rows },
    };

    try {
      if (isEdit && id) {
        await updateReport(id, {
          name: form.name,
          required_permission: form.required_permission,
          definition,
        });
      } else {
        const payload: ReportCreate = {
          key: form.key,
          name: form.name,
          scope: form.scope,
          required_permission: form.required_permission,
          definition,
        };
        await createReport(payload);
      }
      navigate("/bao-cao/builder");
    } catch (e: any) {
      setError(e?.message ?? "Lưu thất bại");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="loading">Đang tải…</div>;

  return (
    <div className="cashflow-page">
      <div className="module-header">
        <div>
          <h1 className="module-header-title">
            {isEdit ? "Chỉnh sửa mẫu báo cáo" : "Tạo mẫu báo cáo mới"}
          </h1>
          <p className="module-header-sub">
            Định nghĩa các dòng dữ liệu, công thức và ô điền tay
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={() => navigate("/bao-cao/builder")}>
          Quay lại
        </button>
      </div>

      {error && <div style={{ color: "#c00", marginBottom: 12, padding: "6px 0" }}>{error}</div>}

      <form onSubmit={handleSubmit}>
        {/* ─── Metadata ─── */}
        <div style={SECTION}>
          <h3 style={{ marginBottom: 14, fontWeight: 600, fontSize: 14 }}>Thông tin cơ bản</h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            {!isEdit && (
              <div style={FIELD}>
                <span style={LABEL}>Key mẫu *</span>
                <input
                  className="filter-select"
                  value={form.key}
                  onChange={(e) => setField("key", e.target.value)}
                  placeholder="vd: bao_cao_doanh_thu"
                  required
                />
              </div>
            )}
            {isEdit && (
              <div style={FIELD}>
                <span style={LABEL}>Key mẫu</span>
                <input className="filter-select" value={form.key} disabled />
              </div>
            )}
            <div style={FIELD}>
              <span style={LABEL}>Tên mẫu *</span>
              <input
                className="filter-select"
                value={form.name}
                onChange={(e) => setField("name", e.target.value)}
                placeholder="vd: Báo cáo doanh thu tháng"
                required
              />
            </div>
            {!isEdit && (
              <div style={FIELD}>
                <span style={LABEL}>Phạm vi</span>
                <select
                  className="filter-select"
                  value={form.scope}
                  onChange={(e) => setField("scope", e.target.value as "global" | "tenant")}
                >
                  <option value="tenant">Tenant (chỉ tenant hiện tại)</option>
                  <option value="global">Toàn hệ thống (global – chỉ admin)</option>
                </select>
              </div>
            )}
            <div style={FIELD}>
              <span style={LABEL}>Quyền xem</span>
              <input
                className="filter-select"
                value={form.required_permission}
                onChange={(e) => setField("required_permission", e.target.value)}
                placeholder="report_builder.view"
              />
            </div>
          </div>
        </div>

        {/* ─── Rows ─── */}
        <div style={SECTION}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <h3 style={{ fontWeight: 600, fontSize: 14 }}>
              Danh sách dòng ({form.rows.length})
            </h3>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {ROW_KIND_OPTIONS.map((k) => (
                <button
                  key={k.value}
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: 12, padding: "3px 10px" }}
                  onClick={() => addRow(k.value)}
                >
                  + {k.label}
                </button>
              ))}
            </div>
          </div>

          {form.rows.length === 0 && (
            <div style={{ textAlign: "center", color: "#888", padding: 32, border: "1px dashed #ccc", borderRadius: 6 }}>
              Chưa có dòng nào. Nhấn nút + bên trên để thêm.
            </div>
          )}

          {form.rows.map((row, idx) => (
            <RowBindingPanel
              key={idx}
              row={row}
              idx={idx}
              total={form.rows.length}
              rows={form.rows}
              handlers={handlers}
              tenantId={tenantId || undefined}
              onChange={(nextRow) => replaceRow(idx, nextRow)}
              onMoveUp={() => moveRow(idx, -1)}
              onMoveDown={() => moveRow(idx, 1)}
              onRemove={() => removeRow(idx)}
            />
          ))}
        </div>

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => navigate("/bao-cao/builder")}
          >
            Hủy
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? "Đang lưu…" : isEdit ? "Cập nhật" : "Tạo mẫu"}
          </button>
        </div>
      </form>
    </div>
  );
}
