import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { useTenant } from "../../lib/TenantContext";
import { ModuleHeader } from "../../components/ui/ModuleHeader";
import { fetchCategories, fetchCashflowFunds } from "./api";
import { CashflowFilterBar } from "./CashflowFilterBar";
import { CashflowTableTab } from "./tabs/CashflowTableTab";
import { CashflowDashboardTab } from "./tabs/CashflowDashboardTab";
import { FundBalanceTab } from "./tabs/FundBalanceTab";
import type { CashflowFilter } from "../../types/cashflow";

type Tab = "transactions" | "dashboard" | "funds";

const CURRENT_YEAR = new Date().getFullYear();
const DEFAULT_FILTER: CashflowFilter = { type: "all", year: CURRENT_YEAR, page: 1, page_size: 50 };

export function CashflowPage() {
  const tenantId = useTenant();
  const [activeTab, setActiveTab] = useState<Tab>("transactions");
  const [filter, setFilter] = useState<CashflowFilter>(DEFAULT_FILTER);

  const { data: categories = [] } = useQuery({
    queryKey: ["cashflow-categories", tenantId],
    queryFn: () => fetchCategories(tenantId || undefined),
  });
  const { data: funds = [] } = useQuery({
    queryKey: ["cashflow-funds", tenantId],
    queryFn: () => fetchCashflowFunds(tenantId || undefined),
  });

  function handleFilterChange(updates: Partial<CashflowFilter>) {
    setFilter((prev) => ({ ...prev, ...updates, page: 1 }));
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: "transactions", label: "Bảng Giao Dịch" },
    { key: "dashboard", label: "Dashboard Phân Tích" },
    { key: "funds", label: "Số Dư Quỹ Hiện Tại" },
  ];

  const dashboardFilter: CashflowFilter = { q: filter.q, type: filter.type, category_id: filter.category_id, fund_id: filter.fund_id, year: filter.year, month: filter.month, date_from: filter.date_from, date_to: filter.date_to, page: 1, page_size: 50 };

  return (
    <div className="cashflow-page">
      {/* Tabs */}
      <div className="cashflow-tabs">
        {tabs.map((t) => (
          <button
            key={t.key}
            className={`cashflow-tab-btn${activeTab === t.key ? " active" : ""}`}
            onClick={() => setActiveTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Module header */}
      <ModuleHeader
        title="Quản Trị Dòng Tiền"
        subtitle="Ghi nhận mọi giao dịch tài chính của doanh nghiệp"
      />

      {/* Filter bar (hidden on funds tab only) */}
      {activeTab !== "funds" && (
        <CashflowFilterBar
          filter={filter}
          categories={categories}
          funds={funds}
          onChange={handleFilterChange}
        />
      )}

      {activeTab === "transactions" && <CashflowTableTab filter={filter} onFilterChange={handleFilterChange} tenantId={tenantId || undefined} />}
      {activeTab === "dashboard" && <CashflowDashboardTab filter={dashboardFilter} tenantId={tenantId || undefined} />}
      {activeTab === "funds" && <FundBalanceTab tenantId={tenantId || undefined} />}
    </div>
  );
}
