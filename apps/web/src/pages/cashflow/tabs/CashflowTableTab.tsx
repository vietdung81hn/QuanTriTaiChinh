import { useQuery } from "@tanstack/react-query";
import { CashflowSummaryKpi } from "../components/CashflowSummaryKpi";
import { CashflowTable } from "../components/CashflowTable";
import { fetchCashflowSummary, fetchCashflowTransactions } from "../api";
import type { CashflowFilter } from "../../../types/cashflow";

type Props = {
  filter: CashflowFilter;
  onFilterChange: (updates: Partial<CashflowFilter>) => void;
  tenantId?: string;
};

export function CashflowTableTab({ filter, onFilterChange, tenantId }: Props) {
  const summaryQuery = useQuery({
    queryKey: ["cashflow-summary", filter, tenantId],
    queryFn: () => fetchCashflowSummary(filter, tenantId),
  });

  const txQuery = useQuery({
    queryKey: ["cashflow-transactions", filter, tenantId],
    queryFn: () => fetchCashflowTransactions(filter, tenantId),
  });

  return (
    <div className="tab-content">
      <CashflowSummaryKpi data={summaryQuery.data} loading={summaryQuery.isLoading} />
      <CashflowTable
        data={txQuery.data}
        loading={txQuery.isLoading}
        error={txQuery.isError}
        filter={filter}
        onPageChange={(page) => onFilterChange({ page })}
        onRetry={() => { summaryQuery.refetch(); txQuery.refetch(); }}
      />
    </div>
  );
}
