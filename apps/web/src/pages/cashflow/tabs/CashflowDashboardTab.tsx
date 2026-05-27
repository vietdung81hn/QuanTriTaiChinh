import { useQuery } from "@tanstack/react-query";
import { CashflowSummaryKpi } from "../components/CashflowSummaryKpi";
import { CashflowDailyChart } from "../components/CashflowDailyChart";
import { CashflowMonthlyChart } from "../components/CashflowMonthlyChart";
import { CashflowStructureChart } from "../components/CashflowStructureChart";
import { CashflowTopChart } from "../components/CashflowTopChart";
import { CashflowPivotTable } from "../components/CashflowPivotTable";
import {
  fetchCashflowSummary,
  fetchCashflowByDay,
  fetchCashflowByMonth,
  fetchInflowStructure,
  fetchOutflowStructure,
  fetchTopCustomers,
  fetchTopSuppliers,
  fetchCategoryPivot,
} from "../api";
import type { CashflowFilter } from "../../../types/cashflow";

type Props = { filter: CashflowFilter; tenantId?: string };

export function CashflowDashboardTab({ filter, tenantId }: Props) {
  const showDailyChart = !!(filter.month || filter.date_from || filter.date_to);

  const summaryQuery = useQuery({
    queryKey: ["cashflow-summary-dash", filter, tenantId],
    queryFn: () => fetchCashflowSummary(filter, tenantId),
  });

  const byDayQuery = useQuery({
    queryKey: ["cashflow-by-day", filter, tenantId],
    queryFn: () => fetchCashflowByDay(filter, tenantId),
    enabled: showDailyChart,
  });

  const byMonthQuery = useQuery({
    queryKey: ["cashflow-by-month", filter, tenantId],
    queryFn: () => fetchCashflowByMonth(filter, tenantId),
  });

  const inflowStructureQuery = useQuery({
    queryKey: ["cashflow-inflow-structure", filter, tenantId],
    queryFn: () => fetchInflowStructure(filter, tenantId),
  });

  const outflowStructureQuery = useQuery({
    queryKey: ["cashflow-outflow-structure", filter, tenantId],
    queryFn: () => fetchOutflowStructure(filter, tenantId),
  });

  const topCustomersQuery = useQuery({
    queryKey: ["cashflow-top-customers", filter, tenantId],
    queryFn: () => fetchTopCustomers(filter, tenantId),
  });

  const topSuppliersQuery = useQuery({
    queryKey: ["cashflow-top-suppliers", filter, tenantId],
    queryFn: () => fetchTopSuppliers(filter, tenantId),
  });

  const pivotQuery = useQuery({
    queryKey: ["cashflow-pivot", filter, tenantId],
    queryFn: () => fetchCategoryPivot(filter, tenantId),
  });

  return (
    <div className="tab-content">
      <CashflowSummaryKpi data={summaryQuery.data} loading={summaryQuery.isLoading} />

      {showDailyChart && (
        <CashflowDailyChart data={byDayQuery.data ?? []} loading={byDayQuery.isLoading} />
      )}

      {byMonthQuery.data ? (
        <div className="chart-monthly-structure">
          <CashflowMonthlyChart data={byMonthQuery.data} />
          <div className="chart-structure-stack">
            <CashflowStructureChart
              title="Cơ Cấu Dòng Thu"
              variant="inflow"
              data={inflowStructureQuery.data ?? []}
            />
            <CashflowStructureChart
              title="Cơ Cấu Dòng Chi"
              variant="outflow"
              data={outflowStructureQuery.data ?? []}
            />
          </div>
        </div>
      ) : (
        <div className="chart-pair">
          <CashflowStructureChart
            title="Cơ Cấu Dòng Thu"
            variant="inflow"
            data={inflowStructureQuery.data ?? []}
          />
          <CashflowStructureChart
            title="Cơ Cấu Dòng Chi"
            variant="outflow"
            data={outflowStructureQuery.data ?? []}
          />
        </div>
      )}

      <div className="chart-pair">
        <CashflowTopChart
          title="Top 10 Khách Hàng (Dòng Thu Lớn Nhất)"
          variant="customers"
          data={topCustomersQuery.data ?? []}
        />
        <CashflowTopChart
          title="Top 10 Nhà Cung Cấp (Dòng Chi Lớn Nhất)"
          variant="suppliers"
          data={topSuppliersQuery.data ?? []}
        />
      </div>

      <CashflowPivotTable data={pivotQuery.data} loading={pivotQuery.isLoading} />
    </div>
  );
}
