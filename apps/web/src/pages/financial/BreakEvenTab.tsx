import { useEffect, useState } from "react";
import { Download, Info, Lightbulb, TrendingUp } from "lucide-react";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { BreakEvenOut } from "../../types/financial";
import { fetchBreakEven } from "./api";

type Props = { planId: string; tenantId?: string };

const MONTH_LABELS = ["T1","T2","T3","T4","T5","T6","T7","T8","T9","T10","T11","T12"];
const DONUT_COLORS = ["#3b82f6","#10b981","#f59e0b","#ef4444","#8b5cf6","#06b6d4","#f97316","#84cc16"];

function fmtVND(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1e9) return (val / 1e9).toFixed(1) + " tỷ";
  if (abs >= 1e6) return (val / 1e6).toFixed(1) + " triệu";
  return val.toLocaleString("vi-VN");
}

function fmtPct(val: number | null): string {
  if (val === null) return "—";
  return val.toFixed(1) + "%";
}

export function BreakEvenTab({ planId, tenantId }: Props) {
  const [data, setData] = useState<BreakEvenOut | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fcAdj, setFcAdj] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetchBreakEven(planId, tenantId)
      .then(setData)
      .catch(() => setError("Không tải được dữ liệu điểm hòa vốn"))
      .finally(() => setLoading(false));
  }, [planId, tenantId]);

  if (loading) return <div className="dashboard-loading">Đang tải...</div>;
  if (error) return <div className="dashboard-error">{error}</div>;
  if (!data) return null;

  const noData = data.status === "no_data";
  const noFC = data.fc_breakdown.length === 0;
  const noVC = data.vc_breakdown.length === 0;

  if (noData) {
    return (
      <div className="dashboard-empty">
        <p>
          Chưa có dữ liệu. Hãy nhấn <strong>[Thu]</strong> trên hàng doanh thu và phân loại{" "}
          <strong>Loại chi phí</strong> (cố định/biến đổi) qua nút ⚙ cho các hàng trong tab{" "}
          <strong>Dự báo P&amp;L</strong>.
        </p>
      </div>
    );
  }

  const achieved = data.status === "achieved";
  const delta = Number(data.actual_ytd) - Number(data.bep);

  // Sensitivity chart data (BEP in tỷ for a compact axis + point labels)
  const toTy = (v: number) => v / 1e9;
  const sensChartData = data.sensitivity.map((s) => ({
    adj: s.fc_adj_pct,
    bep: toTy(Number(s.bep)),
  }));

  // Live break-even for the slider position: FC × (1 + adj%) / (1 − VC ratio)
  const denom = 1 - Number(data.vc_ratio);
  const baseBep = Number(data.bep);
  const bepAdj = denom > 0 ? (Number(data.fc_annual) * (1 + fcAdj / 100)) / denom : 0;
  const bepDelta = bepAdj - baseBep;
  const thumbPct = ((fcAdj + 30) / 60) * 100;

  const commentFc = fcAdj === 0 ? "không đổi" : fcAdj < 0 ? `giảm ${Math.abs(fcAdj)}%` : `tăng ${fcAdj}%`;
  const commentBep =
    fcAdj === 0
      ? "không thay đổi"
      : `${bepDelta < 0 ? "giảm" : "tăng"} ${fmtVND(Math.abs(bepDelta))}`;

  function exportCsv() {
    const header = "Mức thay đổi FC (%),BEP (VND)\n";
    const body = data!.sensitivity.map((s) => `${s.fc_adj_pct},${Number(s.bep)}`).join("\n");
    const current = `\n\nĐiểm hiện tại,${fcAdj}%,${Math.round(bepAdj)}`;
    const blob = new Blob(["﻿" + header + body + current], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "phan-tich-do-nhay-bep.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="breakeven-tab">
      {/* Status banner */}
      <div className={`bep-banner${achieved ? " bep-banner--achieved" : " bep-banner--not-achieved"}`}>
        <span className="bep-banner-status">{achieved ? "ĐÃ VƯỢT ✓" : "CHƯA ĐẠT ✗"}</span>
        <span className="bep-banner-item">Thực tế YTD: <strong>{fmtVND(Number(data.actual_ytd))}</strong></span>
        <span className="bep-banner-item">Điểm hòa vốn: <strong>{fmtVND(Number(data.bep))}</strong></span>
        <span className="bep-banner-item">Chênh: <strong>{delta >= 0 ? "+" : ""}{fmtVND(delta)}</strong></span>
      </div>

      {/* 3 summary cards */}
      <div className="bep-cards">
        <div className="bep-card">
          <div className="bep-card-label">Điểm hòa vốn (BEP)</div>
          <div className="bep-card-val">{fmtVND(Number(data.bep))}</div>
          <div className="bep-card-sub">CP cố định / (1 − Tỷ lệ biến phí)</div>
        </div>
        <div className="bep-card">
          <div className="bep-card-label">Biên độ an toàn (MOS)</div>
          <div className="bep-card-val">{fmtPct(data.mos_pct !== null ? Number(data.mos_pct) : null)}</div>
          <div className="bep-card-sub">(Actual YTD − BEP) / Actual YTD</div>
        </div>
        <div className="bep-card">
          <div className="bep-card-label">Tỷ lệ biến phí (VC Ratio)</div>
          <div className="bep-card-val">{fmtPct(Number(data.vc_ratio) * 100)}</div>
          <div className="bep-card-sub">Tổng biến phí / Doanh thu</div>
        </div>
      </div>

      {/* Section I: Cumulative analysis */}
      <div className="bep-section">
        <div className="bep-section-title">I. Phân tích doanh thu lũy kế vs BEP</div>
        <div style={{ display: "flex", gap: 24, alignItems: "flex-start", flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 300px" }}>
            <ResponsiveContainer width="100%" height={220}>
              <ComposedChart data={data.cumulative_monthly} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" tickFormatter={(m) => MONTH_LABELS[m - 1]} tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => fmtVND(v)} tick={{ fontSize: 10 }} width={70} />
                <Tooltip formatter={(v: number) => fmtVND(v)} labelFormatter={(m) => MONTH_LABELS[Number(m) - 1]} />
                <Bar dataKey="cumulative_plan" name="Lũy kế KH" fill="#93c5fd" />
                <Bar dataKey="cumulative_actual" name="Lũy kế TT" fill="#3b82f6" />
                <Line dataKey="bep" name="BEP lũy kế" stroke="#ef4444" strokeWidth={2} strokeDasharray="5 3" dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div style={{ flex: "1 1 260px", overflowX: "auto" }}>
            <table className="bep-table">
              <thead>
                <tr>
                  <th>Tháng</th>
                  <th>KH lũy kế</th>
                  <th>TT lũy kế</th>
                  <th>BEP</th>
                </tr>
              </thead>
              <tbody>
                {data.cumulative_monthly.map((row) => (
                  <tr key={row.month}>
                    <td>{MONTH_LABELS[row.month - 1]}</td>
                    <td>{fmtVND(Number(row.cumulative_plan))}</td>
                    <td>{fmtVND(Number(row.cumulative_actual))}</td>
                    <td className="bep-ref">{fmtVND(Number(row.bep))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Section II: FC breakdown */}
      <div className="bep-section">
        <div className="bep-section-title">II. Cơ cấu chi phí cố định</div>
        {noFC ? (
          <div className="dashboard-empty-small">Chưa có hàng nào được gán loại "Chi phí cố định"</div>
        ) : (
          <div style={{ display: "flex", gap: 24, alignItems: "flex-start", flexWrap: "wrap" }}>
            <ResponsiveContainer width={160} height={180}>
              <PieChart>
                <Pie data={data.fc_breakdown} dataKey="amount" nameKey="name" cx="50%" cy="50%" innerRadius={45} outerRadius={75}>
                  {data.fc_breakdown.map((_, i) => <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v: number) => fmtVND(v)} />
              </PieChart>
            </ResponsiveContainer>
            <table className="bep-table" style={{ flex: 1 }}>
              <thead>
                <tr><th>Tên chi phí</th><th>Số tiền</th><th>%</th></tr>
              </thead>
              <tbody>
                {data.fc_breakdown.map((item, i) => (
                  <tr key={i}>
                    <td><span className="bep-dot" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />{item.name}</td>
                    <td>{fmtVND(Number(item.amount))}</td>
                    <td>{fmtPct(Number(item.pct))}</td>
                  </tr>
                ))}
                <tr className="bep-total">
                  <td>Tổng</td>
                  <td>{fmtVND(Number(data.fc_annual))}</td>
                  <td>100%</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section III: VC breakdown */}
      <div className="bep-section">
        <div className="bep-section-title">III. Cơ cấu chi phí biến đổi</div>
        {noVC ? (
          <div className="dashboard-empty-small">Chưa có hàng nào được gán loại "Chi phí biến đổi"</div>
        ) : (
          <div style={{ display: "flex", gap: 24, alignItems: "flex-start", flexWrap: "wrap" }}>
            <ResponsiveContainer width={160} height={180}>
              <PieChart>
                <Pie data={data.vc_breakdown} dataKey="amount" nameKey="name" cx="50%" cy="50%" innerRadius={45} outerRadius={75}>
                  {data.vc_breakdown.map((_, i) => <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v: number) => fmtVND(v)} />
              </PieChart>
            </ResponsiveContainer>
            <table className="bep-table" style={{ flex: 1 }}>
              <thead>
                <tr><th>Tên chi phí</th><th>Số tiền</th><th>%</th></tr>
              </thead>
              <tbody>
                {data.vc_breakdown.map((item, i) => (
                  <tr key={i}>
                    <td><span className="bep-dot" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />{item.name}</td>
                    <td>{fmtVND(Number(item.amount))}</td>
                    <td>{fmtPct(Number(item.pct))}</td>
                  </tr>
                ))}
                <tr className="bep-total">
                  <td>Tổng</td>
                  <td>{fmtVND(Number(data.vc_annual))}</td>
                  <td>100%</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section IV: Sensitivity */}
      <div className="bep-section">
        <div className="bep-sens-header">
          <div>
            <div className="bep-section-title">IV. Phân tích độ nhạy (FC ±30%)</div>
            <div className="bep-sens-subtitle">
              Đánh giá tác động của việc thay đổi Chi phí cố định (FC) đến điểm hòa vốn (BEP).
            </div>
          </div>
          <button type="button" className="bep-export-btn" onClick={exportCsv}>
            <Download size={15} /> Xuất báo cáo
          </button>
        </div>

        <div className="bep-sens-grid">
          {/* Left column */}
          <div className="bep-sens-left">
            <div className="bep-slider-control">
              <div className="bep-slider-label">Điều chỉnh FC</div>
              <div className="bep-slider-value">{fcAdj >= 0 ? "+" : ""}{fcAdj}% FC</div>
              <div className="bep-slider-wrap">
                <div className="bep-slider-bubble" style={{ left: `${thumbPct}%` }}>
                  {fcAdj >= 0 ? "+" : ""}{fcAdj}%
                </div>
                <input
                  type="range"
                  min={-30}
                  max={30}
                  step={1}
                  value={fcAdj}
                  onChange={(e) => setFcAdj(Number(e.target.value))}
                  className="bep-slider"
                />
              </div>
              <div className="bep-slider-ticks">
                <span>-30%</span><span>-20%</span><span>-10%</span><span>0%</span>
                <span>+10%</span><span>+20%</span><span>+30%</span>
              </div>
            </div>

            <div className="bep-result-card">
              <div className="bep-result-main">
                <div className="bep-result-icon"><TrendingUp size={20} /></div>
                <div>
                  <div className="bep-card-label">BEP mới</div>
                  <div className="bep-result-val">{fmtVND(bepAdj)}</div>
                  <div className="bep-result-delta">
                    Chênh so với gốc:{" "}
                    <span className={bepDelta < 0 ? "bep-adj-down" : bepDelta > 0 ? "bep-adj-up" : ""}>
                      {fmtVND(bepDelta)} {bepDelta < 0 ? "↓" : bepDelta > 0 ? "↑" : ""}
                    </span>
                  </div>
                </div>
              </div>
              <div className="bep-result-side">
                <div className="bep-legend-block">
                  <div className="bep-legend-row"><span className="bep-dot" style={{ background: "#3b82f6" }} /> BEP gốc (0%)</div>
                  <strong>{fmtVND(baseBep)}</strong>
                </div>
                <div className="bep-legend-block">
                  <div className="bep-legend-row"><span className="bep-dot" style={{ background: "#cbd5e1" }} /> Đơn vị</div>
                  <strong>Tỷ đồng</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Right column: chart */}
          <div className="bep-sens-right">
            <div className="bep-chart-title">Đồ thị độ nhạy: FC vs BEP <Info size={13} /></div>
            <div className="bep-yaxis-label">BEP (tỷ đồng)</div>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={sensChartData} margin={{ top: 24, right: 28, bottom: 24, left: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="adj"
                  type="number"
                  domain={[-30, 30]}
                  ticks={[-30, -20, -10, 0, 10, 20, 30]}
                  tickFormatter={(v) => (v >= 0 ? "+" : "") + v + "%"}
                  tick={{ fontSize: 12 }}
                  label={{ value: "Mức thay đổi FC", position: "bottom", offset: 8, fontSize: 12, fill: "#64748b" }}
                />
                <YAxis tickFormatter={(v) => Number(v).toFixed(1)} domain={[0, "auto"]} tick={{ fontSize: 11 }} width={40} />
                <Tooltip
                  formatter={(v: number) => Number(v).toFixed(1) + " tỷ"}
                  labelFormatter={(v) => (Number(v) >= 0 ? "+" : "") + v + "% FC"}
                />
                <ReferenceLine x={fcAdj} stroke="#ef4444" strokeDasharray="4 3" />
                <Line dataKey="bep" name="BEP" stroke="#3b82f6" strokeWidth={2} dot={{ r: 4, fill: "#3b82f6" }}>
                  <LabelList dataKey="bep" position="top" offset={10} formatter={(v: number) => Number(v).toFixed(1)} fontSize={12} fill="#3b82f6" />
                </Line>
                <ReferenceDot
                  x={fcAdj}
                  y={toTy(bepAdj)}
                  r={6}
                  fill="#ef4444"
                  stroke="#fff"
                  strokeWidth={2}
                  label={{ value: toTy(bepAdj).toFixed(1), position: "top", offset: 12, fill: "#ef4444", fontSize: 12, fontWeight: 600 }}
                />
              </LineChart>
            </ResponsiveContainer>
            <div className="bep-chart-legend">
              <span className="bep-legend-pill">
                <span className="bep-dot" style={{ background: "#ef4444" }} />
                Điểm hiện tại: {fcAdj >= 0 ? "+" : ""}{fcAdj}% FC → BEP mới: {fmtVND(bepAdj)}
              </span>
              <span className="bep-legend-pill">
                <span className="bep-dot" style={{ background: "#3b82f6" }} />
                BEP gốc (0%): {fmtVND(baseBep)}
              </span>
            </div>
          </div>
        </div>

        {/* Comment */}
        <div className="bep-comment">
          <div className="bep-comment-icon"><Lightbulb size={18} /></div>
          <div>
            <strong>Nhận xét</strong>
            <p>
              Khi FC {commentFc}, điểm hòa vốn (BEP) {commentBep} so với kịch bản gốc.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
