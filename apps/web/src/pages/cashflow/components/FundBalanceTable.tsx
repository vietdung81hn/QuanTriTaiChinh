import type { FundBalance } from "../../../types/cashflow";
import { formatVND } from "../utils";

type Props = { funds: FundBalance[]; loading: boolean };

export function FundBalanceTable({ funds, loading }: Props) {
  if (loading) return <div className="skeleton-block" />;

  return (
    <div className="chart-container">
      <h4 className="chart-title">Chi Tiết Số Dư</h4>
      <table className="fund-balance-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Tên quỹ</th>
            <th>Số dư cuối kỳ (hiện tại)</th>
          </tr>
        </thead>
        <tbody>
          {funds.map((fund, i) => (
            <tr key={fund.fund_name}>
              <td>{i + 1}</td>
              <td>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span>{fund.fund_name}</span>
                  {fund.fund_type === "savings" && (
                    <span style={{
                      fontSize: 11, fontWeight: 600,
                      background: "#fef3c7", color: "#92400e",
                      borderRadius: 4, padding: "1px 6px",
                    }}>
                      Tiết kiệm
                    </span>
                  )}
                </div>
              </td>
              <td>
                <div className="fund-balance-cell">
                  <span>{formatVND(fund.balance)}</span>
                  <div className="fund-progress-track">
                    <div
                      className="fund-progress"
                      style={{ width: `${Math.round(fund.ratio * 100)}%` }}
                      aria-label={`${Math.round(fund.ratio * 100)}%`}
                    />
                  </div>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
