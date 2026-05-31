import { useQuery } from "@tanstack/react-query";

import { DebtDashboardKpiGrid } from "./DebtDashboardKpiGrid";
import { DebtHeroBanner } from "./DebtHeroBanner";
import { DebtStructureChart } from "./DebtStructureChart";
import { DebtByCustomerTable } from "./DebtByCustomerTable";
import { DebtBySupplierTable } from "./DebtBySupplierTable";
import {
  fetchDebtDashboard,
  fetchDebtByCustomer,
  fetchDebtBySupplier,
} from "./api";

type Props = {
  year: number;
  month?: number;
  dateFrom?: string;
  dateTo?: string;
  q?: string;
  debtType?: "all" | "receivable" | "payable";
  status?: "all" | "outstanding" | "paid";
  tenantId?: string;
};


export function DebtDashboardTab({ year, month, dateFrom, dateTo, q, debtType, status, tenantId }: Props) {

  const showReceivable = !debtType || debtType === "all" || debtType === "receivable";
  const showPayable    = !debtType || debtType === "all" || debtType === "payable";

  function filterByQ(items: import("../../types/debt").DebtByCustomer[] | undefined) {
    if (!q || !items) return items;
    const lower = q.toLowerCase();
    return items.filter(r => r.account_object_name.toLowerCase().includes(lower));
  }

  function filterByStatus(items: import("../../types/debt").DebtByCustomer[] | undefined) {
    if (!status || status === "all" || !items) return items;
    if (status === "outstanding") return items.filter(r => Number(r.closing_balance) > 0);
    if (status === "paid") return items.filter(r => Number(r.closing_balance) <= 0);
    return items;
  }

  function applyFilters(items: import("../../types/debt").DebtByCustomer[] | undefined) {
    return filterByStatus(filterByQ(items));
  }

  const dashQuery = useQuery({
    queryKey: ["debt-dashboard", year, month, dateFrom, dateTo, tenantId],
    queryFn: () => fetchDebtDashboard(year, month, dateFrom, dateTo, tenantId),
  });

  const byCustomerQuery = useQuery({
    queryKey: ["debt-by-customer", year, month, dateFrom, dateTo, tenantId],
    queryFn: () => fetchDebtByCustomer(year, month, dateFrom, dateTo, tenantId),
  });

  const bySupplierQuery = useQuery({
    queryKey: ["debt-by-supplier", year, month, dateFrom, dateTo, tenantId],
    queryFn: () => fetchDebtBySupplier(year, month, dateFrom, dateTo, tenantId),
  });

  return (
    <div className="tab-content">
      <div
        style={{
          background: "#fef9c3",
          border: "1px solid #fde68a",
          borderRadius: 8,
          padding: "10px 20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 16,
          fontSize: 14,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
          <span>📅</span>
          <span>Kỳ phân tích: Năm {year}</span>
        </div>
        <span style={{ color: "#92400e", fontSize: 12 }}>Số liệu tính theo ngày phát sinh hợp đồng</span>
      </div>

      <DebtDashboardKpiGrid data={dashQuery.data} loading={dashQuery.isLoading} />

      <div style={{ marginTop: 20 }}>
        <DebtHeroBanner data={dashQuery.data} loading={dashQuery.isLoading} />
      </div>

      <div className="chart-pair" style={{ marginTop: 24 }}>
        {showReceivable && (
          <DebtStructureChart
            title="CƠ CẤU DƯ NỢ PHẢI THU (TOP 10)"
            subtitle="Cơ cấu theo dư nợ cuối kỳ"
            data={applyFilters(byCustomerQuery.data)}
            loading={byCustomerQuery.isLoading}
            variant="receivable"
          />
        )}
        {showPayable && (
          <DebtStructureChart
            title="CƠ CẤU DƯ NỢ PHẢI TRẢ (TOP 10)"
            subtitle="Cơ cấu theo dư nợ cuối kỳ"
            data={applyFilters(bySupplierQuery.data)}
            loading={bySupplierQuery.isLoading}
            variant="payable"
          />
        )}
      </div>

      {showReceivable && (
        <div style={{ marginTop: 24 }}>
          <DebtByCustomerTable
            data={applyFilters(byCustomerQuery.data)}
            loading={byCustomerQuery.isLoading}
            year={year}
          />
        </div>
      )}

      {showPayable && (
        <div style={{ marginTop: 24 }}>
          <DebtBySupplierTable
            data={applyFilters(bySupplierQuery.data)}
            loading={bySupplierQuery.isLoading}
            year={year}
          />
        </div>
      )}
    </div>
  );
}
