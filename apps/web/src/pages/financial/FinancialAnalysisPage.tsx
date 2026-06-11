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
const MONTH_LABELS = ["T1","T2","T3","T4","T5","T6","T7","T8","T9","T10","T11","T12"];

/** Tổng số tháng tính từ năm 0 — dùng để so sánh mốc (năm, tháng). */
function periodIndex(year: number, month: number): number {
  return year * 12 + (month - 1);
}

export function FinancialAnalysisPage() {
  const tenantId = useTenant();
  const [activeTab, setActiveTab] = useState<Tab>("pl");
  // Khoảng tháng→tháng (có thể vắt qua nhiều năm). Mặc định cả năm hiện tại.
  const [fromYear, setFromYear] = useState(CURRENT_YEAR);
  const [fromMonth, setFromMonth] = useState(1);
  const [toYear, setToYear] = useState(CURRENT_YEAR);
  const [toMonth, setToMonth] = useState(12);
  const [activePlanId, setActivePlanId] = useState<string | null>(null);

  // Tell the AI assistant which report + năm (bắt đầu) is on screen.
  useSetPageContext({ report: "financial", year: fromYear }, [fromYear]);

  // activePlanId cho tab Điểm Hòa Vốn = kế hoạch của năm bắt đầu.
  useEffect(() => {
    setActivePlanId(null);
    fetchPlans(tenantId || undefined)
      .then((plans) => {
        const match = plans.find((p) => p.year === fromYear);
        setActivePlanId(match?.id ?? null);
      })
      .catch(() => setActivePlanId(null));
  }, [tenantId, fromYear]);

  // Đặt mốc "Từ", kéo theo "Đến" nếu khoảng bị đảo ngược (và ngược lại).
  function setFrom(y: number, m: number) {
    setFromYear(y);
    setFromMonth(m);
    if (periodIndex(y, m) > periodIndex(toYear, toMonth)) {
      setToYear(y);
      setToMonth(m);
    }
  }
  function setTo(y: number, m: number) {
    setToYear(y);
    setToMonth(m);
    if (periodIndex(y, m) < periodIndex(fromYear, fromMonth)) {
      setFromYear(y);
      setFromMonth(m);
    }
  }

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
        <div className="dashboard-filter-bar">
          <label>Từ:</label>
          <select className="filter-select" value={fromMonth} onChange={(e) => setFrom(fromYear, Number(e.target.value))}>
            {MONTH_LABELS.map((lbl, i) => <option key={i} value={i + 1}>{lbl}</option>)}
          </select>
          <select className="filter-select" value={fromYear} onChange={(e) => setFrom(Number(e.target.value), fromMonth)}>
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <span className="dashboard-filter-arrow">→</span>
          <label>Đến:</label>
          <select className="filter-select" value={toMonth} onChange={(e) => setTo(toYear, Number(e.target.value))}>
            {MONTH_LABELS.map((lbl, i) => <option key={i} value={i + 1}>{lbl}</option>)}
          </select>
          <select className="filter-select" value={toYear} onChange={(e) => setTo(Number(e.target.value), toMonth)}>
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {activeTab === "pl" && (
        <PLForecastTab
          fromYear={fromYear}
          fromMonth={fromMonth}
          toYear={toYear}
          toMonth={toMonth}
          tenantId={tenantId || undefined}
        />
      )}

      {activeTab === "dashboard" && (
        <PLDashboardTab
          fromYear={fromYear}
          fromMonth={fromMonth}
          toYear={toYear}
          toMonth={toMonth}
          tenantId={tenantId || undefined}
        />
      )}

      {activeTab === "breakeven" && (
        activePlanId
          ? <BreakEvenTab planId={activePlanId} tenantId={tenantId || undefined} />
          : <div className="dashboard-empty"><p>Chưa có kế hoạch cho năm {fromYear}. Hãy tạo kế hoạch trong tab <strong>Dự báo P&amp;L</strong> trước.</p></div>
      )}
    </div>
  );
}
