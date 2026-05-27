import { useState } from "react";
import { useTenant } from "../../lib/TenantContext";
import { ForecastPlanTab } from "./ForecastPlanTab";
import { ForecastDashboardTab } from "./ForecastDashboardTab";

type Tab = "plan" | "dashboard";

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 6 }, (_, i) => CURRENT_YEAR - 2 + i);
const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

function afterOrEqual(y1: number, m1: number, y2: number, m2: number) {
  return y1 > y2 || (y1 === y2 && m1 >= m2);
}

export function ForecastPage() {
  const tenantId = useTenant();
  const [activeTab, setActiveTab] = useState<Tab>("plan");

  // Plan tab: date range
  const [startYear, setStartYear] = useState(CURRENT_YEAR);
  const [startMonth, setStartMonth] = useState(1);
  const [endYear, setEndYear] = useState(CURRENT_YEAR);
  const [endMonth, setEndMonth] = useState(12);

  // Dashboard tab: single year + upToMonth
  const [dashYear, setDashYear] = useState(CURRENT_YEAR);
  const [dashMonth, setDashMonth] = useState(0);

  function handleStartChange(y: number, m: number) {
    setStartYear(y);
    setStartMonth(m);
    if (!afterOrEqual(endYear, endMonth, y, m)) {
      setEndYear(y);
      setEndMonth(m);
    }
  }

  function handleEndChange(y: number, m: number) {
    setEndYear(y);
    setEndMonth(m);
    if (!afterOrEqual(y, m, startYear, startMonth)) {
      setStartYear(y);
      setStartMonth(m);
    }
  }

  const upToMonth = dashMonth === 0 ? 12 : dashMonth;

  return (
    <div className="cashflow-page">
      {/* Tab bar */}
      <div className="cashflow-tabs">
        <button
          className={`cashflow-tab-btn${activeTab === "plan" ? " active" : ""}`}
          onClick={() => setActiveTab("plan")}
        >
          Kế Hoạch
        </button>
        <button
          className={`cashflow-tab-btn${activeTab === "dashboard" ? " active" : ""}`}
          onClick={() => setActiveTab("dashboard")}
        >
          Theo Dõi Thực Hiện
        </button>
      </div>

      {/* Module header */}
      <div className="module-header">
        <div>
          <h1 className="module-header-title">Dự Báo Dòng Tiền</h1>
          <p className="module-header-sub">Lập kế hoạch và theo dõi dòng tiền theo tháng</p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {activeTab === "plan" && (
            <>
              <label style={{ fontWeight: 500 }}>Từ:</label>
              <select
                value={startMonth}
                onChange={(e) => handleStartChange(startYear, Number(e.target.value))}
                className="filter-select"
              >
                {MONTHS.map((m) => <option key={m} value={m}>Tháng {m}</option>)}
              </select>
              <select
                value={startYear}
                onChange={(e) => handleStartChange(Number(e.target.value), startMonth)}
                className="filter-select"
              >
                {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>

              <label style={{ fontWeight: 500, marginLeft: 4 }}>Đến:</label>
              <select
                value={endMonth}
                onChange={(e) => handleEndChange(endYear, Number(e.target.value))}
                className="filter-select"
              >
                {MONTHS.map((m) => <option key={m} value={m}>Tháng {m}</option>)}
              </select>
              <select
                value={endYear}
                onChange={(e) => handleEndChange(Number(e.target.value), endMonth)}
                className="filter-select"
              >
                {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </>
          )}

          {activeTab === "dashboard" && (
            <>
              <label style={{ fontWeight: 500 }}>Năm:</label>
              <select
                value={dashYear}
                onChange={(e) => setDashYear(Number(e.target.value))}
                className="filter-select"
              >
                {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
              <label style={{ fontWeight: 500, marginLeft: 8 }}>Lũy kế đến:</label>
              <select
                value={dashMonth}
                onChange={(e) => setDashMonth(Number(e.target.value))}
                className="filter-select"
              >
                <option value={0}>Tất cả các tháng</option>
                {MONTHS.map((m) => <option key={m} value={m}>Tháng {m}</option>)}
              </select>
            </>
          )}
        </div>
      </div>

      {activeTab === "plan" && (
        <ForecastPlanTab
          startYear={startYear}
          startMonth={startMonth}
          endYear={endYear}
          endMonth={endMonth}
          tenantId={tenantId || undefined}
        />
      )}
      {activeTab === "dashboard" && (
        <ForecastDashboardTab
          year={dashYear}
          tenantId={tenantId || undefined}
          upToMonth={upToMonth}
        />
      )}
    </div>
  );
}
