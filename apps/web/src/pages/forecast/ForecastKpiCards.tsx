import type { ForecastKpis } from "./forecastDashboard";
import { formatVND, formatVNDAbbrev } from "../cashflow/utils";

function InflowIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="4" x2="12" y2="20" />
      <polyline points="6 14 12 20 18 14" />
    </svg>
  );
}

function OutflowIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="20" x2="12" y2="4" />
      <polyline points="6 10 12 4 18 10" />
    </svg>
  );
}

function NetIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" />
      <rect x="14" y="3" width="7" height="7" />
      <rect x="14" y="14" width="7" height="7" />
      <rect x="3" y="14" width="7" height="7" />
    </svg>
  );
}

function KpiSkeleton() {
  return (
    <div className="kpi-card kpi-skeleton">
      <div className="skeleton-circle" />
      <div>
        <div className="skeleton-line" style={{ width: 80, marginBottom: 8 }} />
        <div className="skeleton-line" style={{ width: 140 }} />
      </div>
    </div>
  );
}

function RateBadge({ rate, invert }: { rate: number; invert?: boolean }) {
  const pct = Math.round(rate * 100);
  const isGood = invert ? pct <= 100 : pct >= 100;
  return (
    <span style={{
      display: "inline-block",
      padding: "1px 6px",
      borderRadius: 4,
      fontSize: 11,
      fontWeight: 600,
      background: isGood ? "#dcfce7" : "#fee2e2",
      color: isGood ? "#15803d" : "#b91c1c",
    }}>
      {pct}%
    </span>
  );
}

function ProgressBar({ rate, color }: { rate: number; color: string }) {
  const pct = Math.min(Math.round(rate * 100), 100);
  return (
    <div style={{ height: 4, background: "#f1f5f9", borderRadius: 2, marginTop: 10 }}>
      <div style={{ height: "100%", width: `${pct}%`, background: color, borderRadius: 2, transition: "width 0.4s" }} />
    </div>
  );
}

type Props = {
  kpis: ForecastKpis | null;
  loading: boolean;
  monthLabel: string;
};

export function ForecastKpiCards({ kpis, loading, monthLabel }: Props) {
  if (loading) {
    return (
      <div className="kpi-row">
        <KpiSkeleton />
        <KpiSkeleton />
        <KpiSkeleton />
      </div>
    );
  }

  if (!kpis) return null;

  const netPositive = kpis.netTt >= 0;

  return (
    <div className="kpi-row">
      {/* Card 1: Thu */}
      <div className="kpi-card">
        <div className="kpi-icon kpi-icon--inflow"><InflowIcon /></div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="kpi-label">TT / DỰ BÁO THU ({monthLabel})</div>
          <div className="kpi-value kpi-value--inflow">{formatVNDAbbrev(kpis.inflowTt)}</div>
          <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
            KH: {formatVNDAbbrev(kpis.inflowKh)} &nbsp; <RateBadge rate={kpis.inflowRate} />
          </div>
          <ProgressBar rate={kpis.inflowRate} color="#16a34a" />
        </div>
      </div>

      {/* Card 2: Chi */}
      <div className="kpi-card">
        <div className="kpi-icon kpi-icon--outflow"><OutflowIcon /></div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="kpi-label">TT / KẾ HOẠCH CHI ({monthLabel})</div>
          <div className="kpi-value kpi-value--outflow">{formatVNDAbbrev(kpis.outflowTt)}</div>
          <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
            KH: {formatVNDAbbrev(kpis.outflowKh)} &nbsp; <RateBadge rate={kpis.outflowRate} invert />
          </div>
          <ProgressBar rate={kpis.outflowRate} color="#dc2626" />
        </div>
      </div>

      {/* Card 3: Net */}
      <div className="kpi-card">
        <div className="kpi-icon kpi-icon--net"><NetIcon /></div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="kpi-label">DÒNG TIỀN THUẦN ({monthLabel})</div>
          <div className={`kpi-value ${netPositive ? "kpi-value--positive" : "kpi-value--negative"}`}>
            {netPositive ? "+" : ""}{formatVND(kpis.netTt)}
          </div>
          <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
            KH: {formatVND(kpis.netKh)}
          </div>
        </div>
      </div>
    </div>
  );
}
