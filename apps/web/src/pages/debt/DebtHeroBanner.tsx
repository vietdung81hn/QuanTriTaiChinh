import type { DebtDashboard } from "../../types/debt";
import { formatVND } from "../cashflow/utils";

type Props = {
  data: DebtDashboard | undefined;
  loading: boolean;
};

export function DebtHeroBanner({ data, loading }: Props) {
  if (loading) {
    return (
      <div
        className="kpi-card kpi-skeleton"
        style={{ borderRadius: 12, padding: "24px 32px", minHeight: 80 }}
      >
        <div className="skeleton-line" style={{ width: 220, marginBottom: 12 }} />
        <div className="skeleton-line" style={{ width: 300 }} />
      </div>
    );
  }

  const netValue = formatVND(data?.net_debt_closing ?? "0");
  const receivable = formatVND(data?.closing_receivable ?? "0");
  const payable = formatVND(data?.closing_payable ?? "0");

  return (
    <div
      style={{
        background: "linear-gradient(135deg, #7c3aed, #a855f7)",
        borderRadius: 12,
        padding: "24px 32px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 24,
        color: "#fff",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <span style={{ fontSize: 28 }}>⚖️</span>
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.7)", letterSpacing: "0.08em", marginBottom: 4 }}>
            CÔNG NỢ RÒNG CUỐI KỲ
          </div>
          <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.2 }}>{netValue}</div>
        </div>
      </div>
      <div style={{ textAlign: "right", fontSize: 13, color: "rgba(255,255,255,0.85)", lineHeight: 1.8 }}>
        <div>Phải thu cuối kỳ: <strong>{receivable}</strong></div>
        <div>Phải trả cuối kỳ: <strong>{payable}</strong></div>
      </div>
    </div>
  );
}
