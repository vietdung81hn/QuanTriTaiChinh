import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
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
  const [selectedSensRow, setSelectedSensRow] = useState<number | null>(null);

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

  // Sensitivity chart data
  const sensChartData = data.sensitivity.map((s) => ({
    label: (s.fc_adj_pct >= 0 ? "+" : "") + s.fc_adj_pct + "%",
    bep: Number(s.bep),
    adj: s.fc_adj_pct,
  }));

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
              <BarChart data={data.cumulative_monthly} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" tickFormatter={(m) => MONTH_LABELS[m - 1]} tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => fmtVND(v)} tick={{ fontSize: 10 }} width={70} />
                <Tooltip formatter={(v: number) => fmtVND(v)} labelFormatter={(m) => MONTH_LABELS[Number(m) - 1]} />
                <Bar dataKey="cumulative_plan" name="Lũy kế KH" fill="#93c5fd" />
                <Bar dataKey="cumulative_actual" name="Lũy kế TT" fill="#3b82f6" />
                <ReferenceLine y={Number(data.bep)} stroke="#ef4444" strokeDasharray="5 3" label={{ value: "BEP", position: "right", fontSize: 11, fill: "#ef4444" }} />
              </BarChart>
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
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section IV: Sensitivity */}
      <div className="bep-section">
        <div className="bep-section-title">IV. Phân tích độ nhạy (FC ±30%)</div>
        <div style={{ display: "flex", gap: 24, alignItems: "flex-start", flexWrap: "wrap" }}>
          <table className="bep-table bep-sensitivity">
            <thead>
              <tr><th>Điều chỉnh FC</th><th>BEP mới</th></tr>
            </thead>
            <tbody>
              {data.sensitivity.map((s, i) => (
                <tr
                  key={i}
                  className={`bep-sens-row${s.fc_adj_pct === 0 ? " bep-sens-base" : ""}${selectedSensRow === i ? " bep-sens-selected" : ""}`}
                  onClick={() => setSelectedSensRow(selectedSensRow === i ? null : i)}
                  style={{ cursor: "pointer" }}
                >
                  <td>{s.fc_adj_pct >= 0 ? "+" : ""}{s.fc_adj_pct}% FC</td>
                  <td>{fmtVND(Number(s.bep))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ flex: "1 1 280px" }}>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={sensChartData} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => fmtVND(v)} tick={{ fontSize: 10 }} width={70} />
                <Tooltip formatter={(v: number) => fmtVND(v)} />
                <Line dataKey="bep" name="BEP" stroke="#3b82f6" dot={(props) => {
                  const active = selectedSensRow !== null && sensChartData[props.index]?.adj === data.sensitivity[selectedSensRow]?.fc_adj_pct;
                  return <circle key={props.index} cx={props.cx} cy={props.cy} r={active ? 6 : 3} fill={active ? "#ef4444" : "#3b82f6"} />;
                }} />
              </LineChart>
            </ResponsiveContainer>
            <div className="bep-sens-hint">Click vào hàng trong bảng để highlight trên biểu đồ</div>
          </div>
        </div>
      </div>
    </div>
  );
}
