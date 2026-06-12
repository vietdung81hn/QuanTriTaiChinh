import type { DebtDashboard } from "../../types/debt";
import { formatVND } from "../cashflow/utils";

type Props = {
  data: DebtDashboard | undefined;
  loading: boolean;
};

export function DebtHeroBanner({ data, loading }: Props) {
  if (loading) {
    return (
      <div className="debt-hero kpi-skeleton">
        <div className="skeleton-line" style={{ width: 220, marginBottom: 12 }} />
        <div className="skeleton-line" style={{ width: 300 }} />
      </div>
    );
  }

  const netValue = formatVND(data?.net_debt_closing ?? "0");
  const receivable = formatVND(data?.closing_receivable ?? "0");
  const payable = formatVND(data?.closing_payable ?? "0");

  return (
    <div className="debt-hero">
      <div className="debt-hero-main">
        <span className="debt-hero-icon">⚖️</span>
        <div>
          <div className="debt-hero-label">CÔNG NỢ RÒNG CUỐI KỲ</div>
          <div className="debt-hero-value">{netValue}</div>
        </div>
      </div>
      <div className="debt-hero-side">
        <div>Phải thu cuối kỳ: <strong>{receivable}</strong></div>
        <div>Phải trả cuối kỳ: <strong>{payable}</strong></div>
      </div>
    </div>
  );
}
