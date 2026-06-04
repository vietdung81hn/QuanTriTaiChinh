import { useEffect, useState } from "react";
import { useTenant } from "../../lib/TenantContext";
import { useSetPageContext } from "../../lib/PageContext";
import { fetchPlans } from "./api";
import { BreakEvenTab } from "./BreakEvenTab";
import { PLDashboardTab } from "./PLDashboardTab";
import { PLForecastTab } from "./PLForecastTab";

type Tab = "pl" | "dashboard" | "breakeven";

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 6 }, (_, i) => CURRENT_YEAR - 2 + i);

export function FinancialAnalysisPage() {
  const tenantId = useTenant();
  const [activeTab, setActiveTab] = useState<Tab>("pl");
  const [year, setYear] = useState(CURRENT_YEAR);
  const [activePlanId, setActivePlanId] = useState<string | null>(null);

  // Tell the AI assistant which report + năm is on screen (drives the audit quick-action).
  useSetPageContext({ report: "financial", year }, [year]);

  // Load plan list to get activePlanId for current year
  useEffect(() => {
    setActivePlanId(null);
    fetchPlans(tenantId || undefined)
      .then((plans) => {
        const match = plans.find((p) => p.year === year);
        setActivePlanId(match?.id ?? null);
      })
      .catch(() => setActivePlanId(null));
  }, [tenantId, year]);

  return (
    <div className="cashflow-page">
      <div className="cashflow-tabs">
        <button
          className={`cashflow-tab-btn${activeTab === "pl" ? " active" : ""}`}
          onClick={() => setActiveTab("pl")}
        >
          Dự báo P&amp;L
        </button>
        <button
          className={`cashflow-tab-btn${activeTab === "dashboard" ? " active" : ""}`}
          onClick={() => setActiveTab("dashboard")}
        >
          Dashboard P&amp;L
        </button>
        <button
          className={`cashflow-tab-btn${activeTab === "breakeven" ? " active" : ""}`}
          onClick={() => setActiveTab("breakeven")}
        >
          Điểm Hòa Vốn
        </button>
      </div>

      <div className="module-header">
        <div>
          <h1 className="module-header-title">Phân Tích Tài Chính</h1>
          <p className="module-header-sub">Lập kế hoạch P&amp;L và theo dõi thực hiện</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <label style={{ fontWeight: 500, fontSize: 13 }}>Năm:</label>
          <select
            className="filter-select"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {activeTab === "pl" && (
        <PLForecastTab
          year={year}
          tenantId={tenantId || undefined}
          onPlanChange={setActivePlanId}
        />
      )}

      {activeTab === "dashboard" && (
        activePlanId
          ? <PLDashboardTab planId={activePlanId} tenantId={tenantId || undefined} />
          : <div className="dashboard-empty"><p>Chưa có kế hoạch cho năm {year}. Hãy tạo kế hoạch trong tab <strong>Dự báo P&amp;L</strong> trước.</p></div>
      )}

      {activeTab === "breakeven" && (
        activePlanId
          ? <BreakEvenTab planId={activePlanId} tenantId={tenantId || undefined} />
          : <div className="dashboard-empty"><p>Chưa có kế hoạch cho năm {year}. Hãy tạo kế hoạch trong tab <strong>Dự báo P&amp;L</strong> trước.</p></div>
      )}
    </div>
  );
}
