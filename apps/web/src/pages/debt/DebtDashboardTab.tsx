import { useQuery, useQueryClient } from "@tanstack/react-query";

import { DebtDashboardKpiGrid } from "./DebtDashboardKpiGrid";
import { DebtHeroBanner } from "./DebtHeroBanner";
import { DebtStructureChart } from "./DebtStructureChart";
import { DebtByCustomerTable } from "./DebtByCustomerTable";
import { DebtBySupplierTable } from "./DebtBySupplierTable";
import {
  fetchDebtDashboard,
  fetchDebtByCustomer,
  fetchDebtBySupplier,
  fetchDebtSupplemental,
  saveDebtSupplemental,
  type SupplementalEntry,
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

type SupplMap = Record<string, { thang_tt: string; nguyen_te: string; so_tien_nt: string; so_tien_tt: string }>;

function computeTargetPeriod(year: number, month?: number, dateTo?: string): string | null {
  if (month !== undefined) {
    const nextM = month === 12 ? 1 : month + 1;
    const nextY = month === 12 ? year + 1 : year;
    return `${nextY}-${String(nextM).padStart(2, "0")}`;
  }
  if (dateTo) {
    const d = new Date(dateTo);
    const m = d.getMonth() + 1;
    const y = d.getFullYear();
    const nextM = m === 12 ? 1 : m + 1;
    const nextY = m === 12 ? y + 1 : y;
    return `${nextY}-${String(nextM).padStart(2, "0")}`;
  }
  return null;
}

function periodToDisplay(period: string): string {
  const [yyyy, mm] = period.split("-");
  return `${mm}/${yyyy}`;
}

function buildSupplMap(
  entries: SupplementalEntry[],
  prefix: "by_customer" | "by_supplier",
  year: number,
  targetPeriod: string | null,
): SupplMap {
  const relevant = entries.filter(e => e.row_key.startsWith(`${prefix}|`));
  const result: SupplMap = {};

  if (targetPeriod) {
    for (const e of relevant) {
      if (e.period === targetPeriod) {
        const id = e.row_key.slice(prefix.length + 1);
        result[id] = { thang_tt: periodToDisplay(e.period), nguyen_te: e.data.nguyen_te ?? "", so_tien_nt: e.data.so_tien_nt ?? "", so_tien_tt: e.data.so_tien_tt ?? "" };
      }
    }
  } else {
    const yearStr = `${year}-`;
    const latest: Record<string, SupplementalEntry> = {};
    for (const e of relevant) {
      if (!e.period.startsWith(yearStr)) continue;
      const id = e.row_key.slice(prefix.length + 1);
      if (!latest[id] || e.updated_at > latest[id].updated_at) latest[id] = e;
    }
    for (const [id, e] of Object.entries(latest)) {
      result[id] = { thang_tt: periodToDisplay(e.period), nguyen_te: e.data.nguyen_te ?? "", so_tien_nt: e.data.so_tien_nt ?? "", so_tien_tt: e.data.so_tien_tt ?? "" };
    }
  }

  return result;
}

export function DebtDashboardTab({ year, month, dateFrom, dateTo, q, debtType, status, tenantId }: Props) {
  const queryClient = useQueryClient();
  const targetPeriod = computeTargetPeriod(year, month, dateTo);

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

  const supplQuery = useQuery({
    queryKey: ["debt-supplemental", year, targetPeriod, tenantId],
    queryFn: () => fetchDebtSupplemental("debt_report", targetPeriod ?? undefined, tenantId),
  });

  const customerSupplMap = buildSupplMap(supplQuery.data ?? [], "by_customer", year, targetPeriod);
  const supplierSupplMap = buildSupplMap(supplQuery.data ?? [], "by_supplier", year, targetPeriod);

  async function handleSave(
    prefix: "by_customer" | "by_supplier",
    accountObjectId: string,
    soTienTt: string,
    nguyenTe: string,
    soTienNt: string,
  ) {
    if (!targetPeriod) return;
    await saveDebtSupplemental(
      "debt_report",
      { scope: "row", period: targetPeriod, row_key: `${prefix}|${accountObjectId}`, data: { so_tien_tt: soTienTt, nguyen_te: nguyenTe, so_tien_nt: soTienNt } },
      tenantId,
    );
    queryClient.invalidateQueries({ queryKey: ["debt-supplemental"] });
  }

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
            targetPeriod={targetPeriod}
            supplMap={customerSupplMap}
            onSave={(id, soTienTt, nguyenTe, soTienNt) => handleSave("by_customer", id, soTienTt, nguyenTe, soTienNt)}
          />
        </div>
      )}

      {showPayable && (
        <div style={{ marginTop: 24 }}>
          <DebtBySupplierTable
            data={applyFilters(bySupplierQuery.data)}
            loading={bySupplierQuery.isLoading}
            year={year}
            targetPeriod={targetPeriod}
            supplMap={supplierSupplMap}
            onSave={(id, soTienTt, nguyenTe, soTienNt) => handleSave("by_supplier", id, soTienTt, nguyenTe, soTienNt)}
          />
        </div>
      )}
    </div>
  );
}
