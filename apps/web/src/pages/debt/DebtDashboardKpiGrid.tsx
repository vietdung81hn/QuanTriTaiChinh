import type { DebtDashboard } from "../../types/debt";
import { formatVND } from "../cashflow/utils";

type Props = {
  data: DebtDashboard | undefined;
  loading: boolean;
};

type CardSpec = {
  label: string;
  sublabel: string;
  value: string;
  valueClass?: string;
  highlight?: "blue" | "orange";
};

function DashKpiCard({ label, sublabel, value, valueClass, highlight }: CardSpec) {
  const cls =
    "kpi-card" +
    (highlight === "blue" ? " kpi-card--total kpi-card--receivable" : "") +
    (highlight === "orange" ? " kpi-card--total kpi-card--payable" : "");
  return (
    <div className={cls}>
      <div>
        <div className="kpi-label">{label}</div>
        <div className="kpi-sub">{sublabel}</div>
        <div className={`kpi-value ${valueClass ?? ""}`}>{value}</div>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="kpi-card kpi-skeleton">
      <div>
        <div className="skeleton-line" style={{ width: 100, marginBottom: 8 }} />
        <div className="skeleton-line" style={{ width: 140 }} />
      </div>
    </div>
  );
}

export function DebtDashboardKpiGrid({ data, loading }: Props) {
  const v = (key: keyof DebtDashboard) => formatVND((data?.[key] ?? "0") as string);

  if (loading) {
    return (
      <div aria-label="Đang tải dữ liệu...">
        <div className="kpi-row kpi-row--4col">{Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}</div>
        <div className="kpi-row kpi-row--4col">{Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}</div>
      </div>
    );
  }

  const receivableCards: CardSpec[] = [
    { label: "ĐẦU KỲ · PHẢI THU",   sublabel: "Dư nợ trước kỳ",           value: v("opening_receivable"),  valueClass: "kpi-value--positive" },
    { label: "PHÁT SINH · PHẢI THU", sublabel: "HĐ mới trong kỳ",          value: v("incurred_receivable"), valueClass: "kpi-value--inflow" },
    { label: "ĐÃ THU · TRONG KỲ",   sublabel: "Thanh toán trong kỳ",       value: v("collected"),           valueClass: "kpi-value--inflow" },
    { label: "CUỐI KỲ · PHẢI THU",  sublabel: "Đầu kỳ + Phát sinh – Đã thu", value: v("closing_receivable"), highlight: "blue" },
  ];

  const payableCards: CardSpec[] = [
    { label: "ĐẦU KỲ · PHẢI TRẢ",   sublabel: "Dư nợ trước kỳ",           value: v("opening_payable"),  valueClass: "kpi-value--outflow" },
    { label: "PHÁT SINH · PHẢI TRẢ", sublabel: "HĐ mới trong kỳ",          value: v("incurred_payable"), valueClass: "kpi-value--outflow" },
    { label: "ĐÃ TRẢ · TRONG KỲ",   sublabel: "Thanh toán trong kỳ",       value: v("paid"),             valueClass: "kpi-value--neutral" },
    { label: "CUỐI KỲ · PHẢI TRẢ",  sublabel: "Đầu kỳ + Phát sinh – Đã trả", value: v("closing_payable"), highlight: "orange" },
  ];

  return (
    <div>
      <div className="kpi-row kpi-row--4col">
        {receivableCards.map((c) => <DashKpiCard key={c.label} {...c} />)}
      </div>
      <div className="kpi-row kpi-row--4col">
        {payableCards.map((c) => <DashKpiCard key={c.label} {...c} />)}
      </div>
    </div>
  );
}
