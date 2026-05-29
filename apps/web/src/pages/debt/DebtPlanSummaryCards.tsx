import type { DebtPlanSummary } from "../../types/debt";
import { formatVND } from "../cashflow/utils";

type Props = {
  data: DebtPlanSummary | undefined;
  loading: boolean;
};

function MoneyIcon({ children }: { children: React.ReactNode }) {
  return <span className="kpi-emoji">{children}</span>;
}

function Card({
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

function Skel() {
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

export function DebtPlanSummaryCards({ data, loading }: Props) {
  if (loading) {
    return (
      <div className="kpi-row" aria-label="Đang tải dữ liệu...">
        <Skel />
        <Skel />
        <Skel />
        <Skel />
        <Skel />
      </div>
    );
  }
  return (
    <div className="kpi-row">
      <Card
        label="Tổng phải thu"
        value={formatVND(data?.total_receivable ?? "0")}
        icon={<MoneyIcon>$</MoneyIcon>}
        iconClass="kpi-icon--inflow"
        valueClass="kpi-value--inflow"
      />
      <Card
        label="Tổng phải trả"
        value={formatVND(data?.total_payable ?? "0")}
        icon={<MoneyIcon>$</MoneyIcon>}
        iconClass="kpi-icon--outflow"
        valueClass="kpi-value--outflow"
      />
      <Card
        label="Đã thanh toán"
        value={formatVND(data?.total_paid ?? "0")}
        icon={<MoneyIcon>✓</MoneyIcon>}
        iconClass="kpi-icon--net"
        valueClass="kpi-value--positive"
      />
      <Card
        label="Còn phải thu/trả"
        value={formatVND(data?.total_remaining ?? "0")}
        icon={<MoneyIcon>⏳</MoneyIcon>}
        iconClass="kpi-icon--net"
      />
      <Card
        label="Quá hạn"
        value={formatVND(data?.total_overdue ?? "0")}
        icon={<MoneyIcon>⚠</MoneyIcon>}
        iconClass="kpi-icon--outflow"
        valueClass="kpi-value--outflow"
      />
    </div>
  );
}
