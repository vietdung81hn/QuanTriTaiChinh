import type { DebtScheduleKpi } from "../../types/debt";
import { formatVND } from "../cashflow/utils";

type Props = {
  data: DebtScheduleKpi | undefined;
  loading: boolean;
};

function KpiCard({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: React.ReactNode;
  valueClass?: string;
}) {
  return (
    <div className="kpi-card" style={{ flex: 1 }}>
      <div>
        <div className="kpi-label">{label}</div>
        <div className={`kpi-value ${valueClass ?? ""}`}>{value}</div>
      </div>
    </div>
  );
}

function KpiSkeleton() {
  return (
    <div className="kpi-card kpi-skeleton" style={{ flex: 1 }}>
      <div>
        <div className="skeleton-line" style={{ width: 90, marginBottom: 8 }} />
        <div className="skeleton-line" style={{ width: 130 }} />
      </div>
    </div>
  );
}

export function DebtScheduleKpi({ data, loading }: Props) {
  if (loading) {
    return (
      <div className="kpi-row" aria-label="Đang tải dữ liệu...">
        {Array.from({ length: 4 }).map((_, i) => <KpiSkeleton key={i} />)}
      </div>
    );
  }

  const netNum = Number(data?.net_expected ?? 0);

  return (
    <div className="kpi-row">
      <KpiCard
        label="Dự kiến Thu (tháng)"
        value={formatVND(data?.expected_inflow ?? "0")}
        valueClass="kpi-value--inflow"
      />
      <KpiCard
        label="Dự kiến Chi (tháng)"
        value={formatVND(data?.expected_outflow ?? "0")}
        valueClass="kpi-value--outflow"
      />
      <KpiCard
        label="Dòng tiền thuần dự kiến"
        value={formatVND(data?.net_expected ?? "0")}
        valueClass={netNum >= 0 ? "kpi-value--positive" : "kpi-value--negative"}
      />
      {/* overdue_count is a COUNT (integer), not currency — rendered as plain number */}
      <KpiCard
        label="Quá hạn chưa thu / trả"
        value={String(data?.overdue_count ?? 0)}
        valueClass="kpi-value--neutral"
      />
    </div>
  );
}
