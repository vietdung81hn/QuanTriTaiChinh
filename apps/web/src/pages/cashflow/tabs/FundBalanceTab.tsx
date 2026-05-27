import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FundBalanceHero } from "../components/FundBalanceHero";
import { FundBalanceTable } from "../components/FundBalanceTable";
import { FundBalancePie } from "../components/FundBalancePie";
import { FundHistoryChart } from "../components/FundHistoryChart";
import { fetchFundBalances, fetchFundHistory } from "../api";

export function FundBalanceTab({ tenantId }: { tenantId?: string }) {
  const [selectedFund, setSelectedFund] = useState<string>("all");
  const [historyYear] = useState(new Date().getFullYear());

  const balancesQuery = useQuery({
    queryKey: ["fund-balances", tenantId],
    queryFn: () => fetchFundBalances(undefined, tenantId),
  });

  const historyQuery = useQuery({
    queryKey: ["fund-history", selectedFund, historyYear, tenantId],
    queryFn: () => fetchFundHistory(selectedFund, historyYear, undefined, tenantId),
  });

  return (
    <div className="tab-content">
      <FundBalanceHero
        totalBalance={balancesQuery.data?.total_balance}
        loading={balancesQuery.isLoading}
      />

      <div className="fund-split">
        <div className="fund-split-left">
          <FundBalanceTable
            funds={balancesQuery.data?.funds ?? []}
            loading={balancesQuery.isLoading}
          />
        </div>
        <div className="fund-split-right">
          {balancesQuery.data && <FundBalancePie funds={balancesQuery.data.funds} />}
        </div>
      </div>

      {balancesQuery.data && (
        <div className="fund-history-controls">
          <label>
            Chọn quỹ:
            <select value={selectedFund} onChange={(e) => setSelectedFund(e.target.value)}>
              <option value="all">Tất cả quỹ</option>
              <option value="cash">Tiền mặt</option>
              {balancesQuery.data.funds
                .filter((f) => f.bank_account_id !== null)
                .map((f) => (
                  <option key={f.bank_account_id!} value={f.bank_account_id!}>
                    {f.fund_name}
                  </option>
                ))}
            </select>
          </label>
        </div>
      )}

      {historyQuery.data && <FundHistoryChart data={historyQuery.data} />}
    </div>
  );
}
