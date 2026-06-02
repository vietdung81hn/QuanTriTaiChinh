import { useEffect, useMemo, useState } from "react";

import { useTenant } from "../../lib/TenantContext";
import { isFormula } from "../forecast/formula";
import { fetchReportRun, listReports, saveGrid } from "./api";
import { ReportGrid, type Period } from "./components/ReportGrid";
import { buildReportEvaluator } from "./components/useReportGridEvaluator";
import type { GridCellUpsert, GridRowOut, ReportListItem, ReportRunOut } from "./reportTypes";

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 6 }, (_, i) => CURRENT_YEAR - 2 + i);
const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

function periodsInRange(sy: number, sm: number, ey: number, em: number): Period[] {
  const out: Period[] = [];
  let y = sy;
  let m = sm;
  while (y < ey || (y === ey && m <= em)) {
    out.push({ year: y, month: m, key: y * 100 + m });
    m++;
    if (m > 12) { m = 1; y++; }
  }
  return out;
}

type Edits = Record<string, Record<number, string>>;

function initialEdits(run: ReportRunOut, periods: Period[]): Edits {
  const edits: Edits = {};
  for (const r of run.rows) {
    if (r.kind !== "manual") continue;
    edits[r.key] = {};
    for (const p of periods) {
      const f = r.cell_formulas?.[p.key];
      if (f) edits[r.key][p.key] = f;
      else if (r.cells[p.key] !== undefined && Number(r.cells[p.key]) !== 0) {
        edits[r.key][p.key] = String(Number(r.cells[p.key]));
      } else {
        edits[r.key][p.key] = "";
      }
    }
  }
  return edits;
}

function applyEdits(rows: GridRowOut[], periods: Period[], edits: Edits): GridRowOut[] {
  return rows.map((r) => {
    if (r.kind !== "manual") return r;
    const cells: Record<string, string | number> = {};
    const cell_formulas: Record<string, string> = {};
    for (const p of periods) {
      const text = edits[r.key]?.[p.key] ?? "";
      if (isFormula(text)) cell_formulas[p.key] = text;
      else if (text !== "") cells[p.key] = Number(text);
    }
    return { ...r, cells, cell_formulas };
  });
}

export function ReportRunnerPage() {
  const tenantId = useTenant();
  const [reports, setReports] = useState<ReportListItem[]>([]);
  const [selectedKey, setSelectedKey] = useState<string>("");
  const [startYear, setStartYear] = useState(CURRENT_YEAR);
  const [startMonth, setStartMonth] = useState(1);
  const [endYear, setEndYear] = useState(CURRENT_YEAR);
  const [endMonth, setEndMonth] = useState(6);

  const [run, setRun] = useState<ReportRunOut | null>(null);
  const [edits, setEdits] = useState<Edits>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const periods = useMemo(
    () => periodsInRange(startYear, startMonth, endYear, endMonth),
    [startYear, startMonth, endYear, endMonth],
  );

  useEffect(() => {
    listReports().then(setReports).catch((e) => setError(e?.message ?? "Lỗi tải danh sách báo cáo"));
  }, [tenantId]);

  useEffect(() => {
    if (!selectedKey) { setRun(null); return; }
    setLoading(true);
    setError(null);
    fetchReportRun(selectedKey, startYear, startMonth, endYear, endMonth, tenantId || undefined)
      .then((data) => {
        setRun(data);
        setEdits(initialEdits(data, periods));
      })
      .catch((e) => { setRun(null); setError(e?.message ?? "Lỗi chạy báo cáo"); })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey, startYear, startMonth, endYear, endMonth, tenantId]);

  const effectiveRows = useMemo(
    () => (run ? applyEdits(run.rows, periods, edits) : []),
    [run, periods, edits],
  );

  function editText(rowKey: string, pk: number): string {
    return edits[rowKey]?.[pk] ?? "";
  }

  function onEdit(rowKey: string, pk: number, text: string) {
    setEdits((prev) => ({ ...prev, [rowKey]: { ...(prev[rowKey] ?? {}), [pk]: text } }));
  }

  async function handleSave() {
    if (!run) return;
    setSaving(true);
    setError(null);
    try {
      const evaluator = buildReportEvaluator(effectiveRows, periods.map((p) => p.key));
      const cells: GridCellUpsert[] = [];
      effectiveRows.forEach((r, ri) => {
        if (r.kind !== "manual") return;
        periods.forEach((p, ci) => {
          const text = edits[r.key]?.[p.key] ?? "";
          if (text === "") return;
          if (isFormula(text)) {
            const v = evaluator.evalCell(ci, ri).value ?? 0;
            cells.push({ row_key: r.key, year: p.year, month: p.month, value: v, formula: text });
          } else {
            cells.push({ row_key: r.key, year: p.year, month: p.month, value: Number(text) || 0, formula: null });
          }
        });
      });
      await saveGrid(
        selectedKey,
        { start_year: startYear, start_month: startMonth, end_year: endYear, end_month: endMonth, cells },
        tenantId || undefined,
      );
      // Re-run to confirm persistence and refresh bound + manual values.
      const data = await fetchReportRun(selectedKey, startYear, startMonth, endYear, endMonth, tenantId || undefined);
      setRun(data);
      setEdits(initialEdits(data, periods));
    } catch (e: any) {
      setError(e?.message ?? "Lưu thất bại");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="cashflow-page">
      <div className="module-header">
        <div>
          <h1 className="module-header-title">Báo Cáo Theo Mẫu</h1>
          <p className="module-header-sub">Chạy báo cáo, điền tay và đặt công thức theo kỳ</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <select className="filter-select" value={selectedKey} onChange={(e) => setSelectedKey(e.target.value)}>
            <option value="">— Chọn báo cáo —</option>
            {reports.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}
          </select>
          <label style={{ fontWeight: 500 }}>Từ:</label>
          <select className="filter-select" value={startMonth} onChange={(e) => setStartMonth(Number(e.target.value))}>
            {MONTHS.map((m) => <option key={m} value={m}>Tháng {m}</option>)}
          </select>
          <select className="filter-select" value={startYear} onChange={(e) => setStartYear(Number(e.target.value))}>
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <label style={{ fontWeight: 500 }}>Đến:</label>
          <select className="filter-select" value={endMonth} onChange={(e) => setEndMonth(Number(e.target.value))}>
            {MONTHS.map((m) => <option key={m} value={m}>Tháng {m}</option>)}
          </select>
          <select className="filter-select" value={endYear} onChange={(e) => setEndYear(Number(e.target.value))}>
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <button className="btn-primary" disabled={!run || saving} onClick={handleSave}>
            {saving ? "Đang lưu…" : "Lưu"}
          </button>
        </div>
      </div>

      {error && <div className="error-banner" style={{ color: "#c00", padding: 8 }}>{error}</div>}
      {loading && <div className="loading">Đang tải…</div>}
      {run && !loading && (
        <ReportGrid rows={effectiveRows} periods={periods} editText={editText} onEdit={onEdit} />
      )}
    </div>
  );
}
