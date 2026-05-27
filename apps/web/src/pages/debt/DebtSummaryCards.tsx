import type { DebtSummary } from "../../types/debt";
import { formatVND } from "../cashflow/utils";

type Props = {
  data: DebtSummary | undefined;
  loading: boolean;
};

function ReceivableIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="4" x2="12" y2="20" />
      <polyline points="6 14 12 20 18 14" />
    </svg>
  );
}

function PayableIcon() {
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
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="18" x2="21" y2="18" />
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

export function DebtSummaryCards({ data, loading }: Props) {
  if (loading) {
    return (
      <div className="kpi-row" aria-label="Đang tải dữ liệu...">
        <KpiSkeleton />
        <KpiSkeleton />
        <KpiSkeleton />
      </div>
    );
  }

  return (
    <div className="kpi-row">
      <KpiCard
        label="Tổng phải thu"
        value={formatVND(data?.total_receivable ?? "0")}
        icon={<ReceivableIcon />}
        iconClass="kpi-icon--inflow"
        valueClass="kpi-value--inflow"
      />
      <KpiCard
        label="Tổng phải trả"
        value={formatVND(data?.total_payable ?? "0")}
        icon={<PayableIcon />}
        iconClass="kpi-icon--outflow"
        valueClass="kpi-value--outflow"
      />
      <KpiCard
        label="Công nợ ròng"
        value={formatVND(data?.net_debt ?? "0")}
        icon={<NetIcon />}
        iconClass="kpi-icon--net"
        valueClass="kpi-value--positive"
      />
    </div>
  );
}
