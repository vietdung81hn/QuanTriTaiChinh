import type { CashflowSummary } from "../../../types/cashflow";
import { formatVND, formatSign } from "../utils";

type Props = {
  data: CashflowSummary | undefined;
  loading: boolean;
};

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
      <path d="M12 3C7 3 3 7 3 12s4 9 9 9 9-4 9-9" />
      <path d="M15 9l3-3-3-3" />
      <path d="M8 12h8" />
    </svg>
  );
}

function KpiCard({
  label,
  value,
  icon,
  iconClass,
  valueClass,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  iconClass: string;
  valueClass?: string;
}) {
  return (
    <div className="kpi-card">
      <div className={`kpi-icon ${iconClass}`}>{icon}</div>
      <div>
        <div className="kpi-label">{label}</div>
        <div className={`kpi-value ${valueClass ?? ""}`}>{value}</div>
      </div>
    </div>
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

export function CashflowSummaryKpi({ data, loading }: Props) {
  if (loading) {
    return (
      <div className="kpi-row" aria-label="Đang tải dữ liệu...">
        <KpiSkeleton />
        <KpiSkeleton />
        <KpiSkeleton />
      </div>
    );
  }

  const net = Number(data?.net_cashflow ?? 0);

  return (
    <div className="kpi-row">
      <KpiCard
        label="Tổng dòng thu"
        value={formatVND(data?.total_inflow ?? "0")}
        icon={<InflowIcon />}
        iconClass="kpi-icon--inflow"
        valueClass="kpi-value--inflow"
      />
      <KpiCard
        label="Tổng dòng chi"
        value={formatVND(data?.total_outflow ?? "0")}
        icon={<OutflowIcon />}
        iconClass="kpi-icon--outflow"
        valueClass="kpi-value--outflow"
      />
      <KpiCard
        label="Dòng tiền thuần"
        value={formatSign(data?.net_cashflow ?? "0")}
        icon={<NetIcon />}
        iconClass="kpi-icon--net"
        valueClass={net >= 0 ? "kpi-value--positive" : "kpi-value--negative"}
      />
    </div>
  );
}
