import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardOut, FlowRowSummary } from "../../types/financial";
import { fetchDashboard } from "./api";

type Props = { year: number; tenantId?: string };

const MONTH_LABELS = ["T1","T2","T3","T4","T5","T6","T7","T8","T9","T10","T11","T12"];
const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 6 }, (_, i) => CURRENT_YEAR - 2 + i);

/** Tổng số tháng tính từ năm 0 — dùng để so sánh/sắp xếp mốc (năm, tháng). */
function periodIndex(year: number, month: number): number {
  return year * 12 + (month - 1);
}

function fmtVND(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1e9) return (val / 1e9).toFixed(1) + " tỷ";
  if (abs >= 1e6) return (val / 1e6).toFixed(1) + " triệu";
  return val.toLocaleString("vi-VN");
}

function fmtPct(val: number): string {
  return val.toFixed(1) + "%";
}

function FlowTable({ rows, label }: { rows: FlowRowSummary[]; label: string }) {
  if (rows.length === 0) return null;
  return (
    <div className="dashboard-flow-section">
      <div className="dashboard-flow-title">{label}</div>
      <table className="bep-table">
        <thead>
          <tr>
            <th>Chỉ tiêu</th>
            <th>KH</th>
            <th>TT</th>
            <th>% Đạt</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <td>{r.name}</td>
              <td>{fmtVND(Number(r.plan_total))}</td>
              <td>{fmtVND(Number(r.actual_total))}</td>
              <td>{fmtPct(Number(r.achievement_pct))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PLDashboardTab({ year, tenantId }: Props) {
  const [data, setData] = useState<DashboardOut | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fromYear, setFromYear] = useState(year);
  const [fromMonth, setFromMonth] = useState(1);
  const [toYear, setToYear] = useState(year);
  const [toMonth, setToMonth] = useState(12);

  // Khi đổi năm ở header → đặt lại khoảng về cả năm đó (T1–T12).
  useEffect(() => {
    setFromYear(year);
    setFromMonth(1);
    setToYear(year);
    setToMonth(12);
  }, [year]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetchDashboard(fromYear, fromMonth, toYear, toMonth, tenantId)
      .then(setData)
      .catch(() => setError("Không tải được dữ liệu dashboard"))
      .finally(() => setLoading(false));
  }, [fromYear, fromMonth, toYear, toMonth, tenantId]);

  // Đặt mốc "Từ", kéo theo "Đến" nếu khoảng bị đảo ngược.
  function setFrom(y: number, m: number) {
    setFromYear(y);
    setFromMonth(m);
    if (periodIndex(y, m) > periodIndex(toYear, toMonth)) {
      setToYear(y);
      setToMonth(m);
    }
  }
  function setTo(y: number, m: number) {
    setToYear(y);
    setToMonth(m);
    if (periodIndex(y, m) < periodIndex(fromYear, fromMonth)) {
      setFromYear(y);
      setFromMonth(m);
    }
  }

  const monthFilter = (
    <div className="dashboard-filter-bar">
      <label>Từ:</label>
      <select className="filter-select" value={fromMonth} onChange={(e) => setFrom(fromYear, Number(e.target.value))}>
        {MONTH_LABELS.map((lbl, i) => <option key={i} value={i + 1}>{lbl}</option>)}
      </select>
      <select className="filter-select" value={fromYear} onChange={(e) => setFrom(Number(e.target.value), fromMonth)}>
        {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
      <span className="dashboard-filter-arrow">→</span>
      <label>Đến:</label>
      <select className="filter-select" value={toMonth} onChange={(e) => setTo(toYear, Number(e.target.value))}>
        {MONTH_LABELS.map((lbl, i) => <option key={i} value={i + 1}>{lbl}</option>)}
      </select>
      <select className="filter-select" value={toYear} onChange={(e) => setTo(Number(e.target.value), toMonth)}>
        {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
    </div>
  );

  if (loading) return <div className="dashboard-tab">{monthFilter}<div className="dashboard-loading">Đang tải...</div></div>;
  if (error) return <div className="dashboard-tab">{monthFilter}<div className="dashboard-error">{error}</div></div>;

  const hasData = data && (data.thu_rows.length > 0 || data.chi_rows.length > 0);

  if (!hasData) {
    return (
      <div className="dashboard-tab">
        {monthFilter}
        <div className="dashboard-empty">
          <p>
          Chưa có dữ liệu. Hãy vào tab <strong>Dự báo P&amp;L</strong> và nhấn nút{" "}
            <strong>[Thu]</strong> hoặc <strong>[Chi]</strong> trên các hàng tổng hợp.
          </p>
        </div>
      </div>
    );
  }

  const netPlan = Number(data.net_plan);
  const netActual = Number(data.net_actual);
  const thuPlan = Number(data.total_thu_plan);
  const thuActual = Number(data.total_thu_actual);
  const chiPlan = Number(data.total_chi_plan);
  const chiActual = Number(data.total_chi_actual);

  // Nhãn trục X: gắn năm khi khoảng trải qua nhiều năm để tránh trùng tháng.
  const crossYear = data.monthly.some((p) => p.year !== data.monthly[0]?.year);
  const chartData = data.monthly.map((p) => ({
    ...p,
    label: crossYear ? `T${p.month}/${String(p.year).slice(2)}` : `T${p.month}`,
  }));

  return (
    <div className="dashboard-tab">
      {monthFilter}

      {/* 3 summary KPI cards */}
      <div className="dashboard-kpi-grid">
        <div className="dashboard-kpi-card">
          <div className="dashboard-kpi-label">Tổng Thu</div>
          <div className="dashboard-kpi-row">
            <span className="dashboard-kpi-sub">Kế hoạch</span>
            <span className="dashboard-kpi-val">{fmtVND(thuPlan)}</span>
          </div>
          <div className="dashboard-kpi-row">
            <span className="dashboard-kpi-sub">Thực tế</span>
            <span className="dashboard-kpi-val">{fmtVND(thuActual)}</span>
          </div>
          <div className={`dashboard-kpi-badge${thuPlan > 0 && thuActual >= thuPlan ? " achieved" : ""}`}>
            {thuPlan > 0 ? fmtPct((thuActual / thuPlan) * 100) + " KH" : "—"}
          </div>
        </div>

        <div className="dashboard-kpi-card">
          <div className="dashboard-kpi-label">Tổng Chi</div>
          <div className="dashboard-kpi-row">
            <span className="dashboard-kpi-sub">Kế hoạch</span>
            <span className="dashboard-kpi-val">{fmtVND(chiPlan)}</span>
          </div>
          <div className="dashboard-kpi-row">
            <span className="dashboard-kpi-sub">Thực tế</span>
            <span className="dashboard-kpi-val">{fmtVND(chiActual)}</span>
          </div>
          <div className={`dashboard-kpi-badge${chiPlan > 0 && chiActual > chiPlan ? " over-budget" : ""}`}>
            {chiPlan > 0 ? fmtPct((chiActual / chiPlan) * 100) + " KH" : "—"}
          </div>
        </div>

        <div className="dashboard-kpi-card">
          <div className="dashboard-kpi-label">Lợi nhuận thuần</div>
          <div className="dashboard-kpi-row">
            <span className="dashboard-kpi-sub">Kế hoạch</span>
            <span className="dashboard-kpi-val">{fmtVND(netPlan)}</span>
          </div>
          <div className="dashboard-kpi-row">
            <span className="dashboard-kpi-sub">Thực tế</span>
            <span className="dashboard-kpi-val">{fmtVND(netActual)}</span>
          </div>
          <div className={`dashboard-kpi-badge${netActual >= 0 ? " achieved" : " over-budget"}`}>
            {netActual >= 0 ? "Dương" : "Âm"}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="dashboard-charts-grid">
        {/* Chart 1: Thu vs Chi vs Net monthly */}
        <div className="dashboard-chart-box" style={{ gridColumn: "span 2" }}>
          <div className="dashboard-chart-title">Thu – Chi – Lợi nhuận theo tháng (kế hoạch)</div>
          <ResponsiveContainer width="100%" height={240}>
            <ComposedChart
              data={chartData}
              margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => fmtVND(v)} tick={{ fontSize: 10 }} width={70} />
              <Tooltip formatter={(v: number) => fmtVND(v)} />
              <Legend />
              <Bar dataKey="thu_plan" name="Thu KH" fill="#93c5fd" />
              <Bar dataKey="thu_actual" name="Thu TT" fill="#3b82f6" />
              <Bar dataKey="chi_plan" name="Chi KH" fill="#fca5a5" />
              <Bar dataKey="chi_actual" name="Chi TT" fill="#ef4444" />
              <Line dataKey="net_plan" name="Net KH" stroke="#f59e0b" dot={false} strokeDasharray="4 2" />
              <Line dataKey="net_actual" name="Net TT" stroke="#10b981" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Chart 2: % achieved per thu row */}
        {data.thu_rows.length > 0 && (
          <div className="dashboard-chart-box">
            <div className="dashboard-chart-title">% Đạt kế hoạch — Nguồn Thu</div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                layout="vertical"
                data={data.thu_rows.map((r) => ({
                  name: r.name,
                  pct: Number(r.achievement_pct),
                }))}
                margin={{ top: 8, right: 32, bottom: 0, left: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" tickFormatter={(v) => v + "%"} tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={120} />
                <Tooltip formatter={(v: number) => fmtPct(v)} />
                <Bar dataKey="pct" name="% Đạt KH" fill="#3b82f6" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Chart 3: % achieved per chi row */}
        {data.chi_rows.length > 0 && (
          <div className="dashboard-chart-box">
            <div className="dashboard-chart-title">% Thực hiện kế hoạch — Nguồn Chi</div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                layout="vertical"
                data={data.chi_rows.map((r) => ({
                  name: r.name,
                  pct: Number(r.achievement_pct),
                }))}
                margin={{ top: 8, right: 32, bottom: 0, left: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" tickFormatter={(v) => v + "%"} tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={120} />
                <Tooltip formatter={(v: number) => fmtPct(v)} />
                <Bar dataKey="pct" name="% Thực hiện KH" fill="#ef4444" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Breakdown tables */}
      <div className="dashboard-flow-tables">
        <FlowTable rows={data.thu_rows} label="Nguồn Thu" />
        <FlowTable rows={data.chi_rows} label="Nguồn Chi" />
      </div>
    </div>
  );
}
