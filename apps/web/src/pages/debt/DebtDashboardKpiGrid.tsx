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
  if (highlight === "blue") {
    return (
      <div
        className="kpi-card"
        style={{ background: "linear-gradient(135deg, #1d4ed8, #1e40af)", color: "#fff", flex: 1 }}
      >
        <div>
          <div className="kpi-label" style={{ color: "rgba(255,255,255,0.75)" }}>{label}</div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.55)", marginBottom: 4 }}>{sublabel}</div>
          <div className="kpi-value" style={{ color: "#fff" }}>{value}</div>
        </div>
      </div>
    );
  }
  if (highlight === "orange") {
    return (
      <div
        className="kpi-card"
        style={{ background: "linear-gradient(135deg, #f97316, #ef4444)", color: "#fff", flex: 1 }}
      >
        <div>
          <div className="kpi-label" style={{ color: "rgba(255,255,255,0.75)" }}>{label}</div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.55)", marginBottom: 4 }}>{sublabel}</div>
          <div className="kpi-value" style={{ color: "#fff" }}>{value}</div>
        </div>
      </div>
    );
  }
  return (
    <div className="kpi-card" style={{ flex: 1 }}>
      <div>
        <div className="kpi-label">{label}</div>
        <div style={{ fontSize: 11, color: "#9ca3af", marginBottom: 4 }}>{sublabel}</div>
        <div className={`kpi-value ${valueClass ?? ""}`}>{value}</div>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="kpi-card kpi-skeleton" style={{ flex: 1 }}>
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
