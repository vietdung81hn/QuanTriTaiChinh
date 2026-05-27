import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { useTenant } from "../../lib/TenantContext";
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
      <div className="module-header">
        <div>
          <h1 className="module-header-title">Quản Trị Dòng Tiền</h1>
          <p className="module-header-sub">Ghi nhận mọi giao dịch tài chính của doanh nghiệp</p>
        </div>
        <div className="module-header-actions">
          <button disabled title="Làm mới dữ liệu">↺ Làm mới</button>
          <button disabled className="btn-primary" title="Tính năng chưa khả dụng">
            + Thêm giao dịch <span className="btn-count">5</span>
          </button>
          <button disabled className="btn-teal" title="Tính năng chưa khả dụng">Thêm hàng loạt</button>
          <button disabled className="btn-purple" title="Tính năng chưa khả dụng">⇄ Chuyển quỹ</button>
          <button disabled className="btn-orange" title="Tính năng chưa khả dụng">🔒 Khóa tháng</button>
          <button disabled className="btn-icon" title="Lịch sử thao tác">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <polyline points="12 6 12 12 16 14"/>
            </svg>
          </button>
        </div>
      </div>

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
