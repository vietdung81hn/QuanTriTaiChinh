import { useState } from "react";

import { useTenant } from "../../lib/TenantContext";
import { DebtFilterBar } from "./DebtFilterBar";
import { DebtTableTab } from "./DebtTableTab";
import { DebtDashboardTab } from "./DebtDashboardTab";
import { DebtScheduleTab } from "./DebtScheduleTab";
import { DebtPlanTab } from "./DebtPlanTab";
import type { DebtFilter } from "../../types/debt";

type Tab = "bang" | "dashboard" | "lich" | "ke-hoach";

const CURRENT_YEAR = new Date().getFullYear();
const CURRENT_MONTH = new Date().getMonth() + 1;

const DEFAULT_FILTER: DebtFilter = {
  debt_type: "all",
  status: "all",
  year: CURRENT_YEAR,
  month: CURRENT_MONTH,
  page: 1,
  page_size: 50,
};

const TABS: { key: Tab; label: string }[] = [
  { key: "bang", label: "Bảng" },
  { key: "dashboard", label: "Dashboard" },
  { key: "lich", label: "Lịch Công Nợ" },
  { key: "ke-hoach", label: "Kế hoạch" },
];

export function DebtPage() {
  const tenantId = useTenant();
  const [activeTab, setActiveTab] = useState<Tab>("bang");
  const [filter, setFilter] = useState<DebtFilter>(DEFAULT_FILTER);

  function handleFilterChange(updates: Partial<DebtFilter>) {
    setFilter((prev) => ({ ...prev, page: 1, ...updates }));
  }

  return (
    <div className="cashflow-page">
      <div className="cashflow-tabs">
        {TABS.map((t) => (
          <button
            key={t.key}
            className={`cashflow-tab-btn${activeTab === t.key ? " active" : ""}`}
            onClick={() => setActiveTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="module-header">
        <div>
          <h1 className="module-header-title">Công Nợ</h1>
          <p className="module-header-sub">Theo dõi công nợ phải thu và phải trả</p>
        </div>
      </div>

      {activeTab !== "ke-hoach" && (
        <DebtFilterBar filter={filter} onChange={handleFilterChange} />
      )}

      {activeTab === "bang" && (
        <DebtTableTab
          filter={filter}
          onFilterChange={handleFilterChange}
          tenantId={tenantId || undefined}
        />
      )}
      {activeTab === "dashboard" && (
        <DebtDashboardTab
          year={filter.year ?? CURRENT_YEAR}
          month={filter.month}
          dateFrom={filter.date_from}
          dateTo={filter.date_to}
          q={filter.q}
          debtType={filter.debt_type ?? "all"}
          status={filter.status ?? "all"}
          tenantId={tenantId || undefined}
        />
      )}
      {activeTab === "lich" && (
        <DebtScheduleTab
          year={filter.year ?? CURRENT_YEAR}
          month={filter.month ?? CURRENT_MONTH}
          debtType={filter.debt_type ?? "all"}
          tenantId={tenantId || undefined}
          onMonthChange={(y, m) => handleFilterChange({ year: y, month: m })}
          onDebtTypeChange={(dt) => handleFilterChange({ debt_type: dt })}
        />
      )}
      {activeTab === "ke-hoach" && (
        <DebtPlanTab tenantId={tenantId || undefined} />
      )}
    </div>
  );
}
