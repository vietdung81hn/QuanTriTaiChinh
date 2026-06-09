import { Route, Routes, Navigate, NavLink } from "react-router-dom";
import { USER_GUIDE_ITEMS } from "./guides";
import { CashflowGuide } from "./CashflowGuide";
import { DebtGuide } from "./DebtGuide";
import { FinancialGuide } from "./FinancialGuide";
import { ForecastGuide } from "./ForecastGuide";
import { MarketingAnalyticsGuide } from "./MarketingAnalyticsGuide";
import { DatasourceSetupGuide } from "./DatasourceSetupGuide";

export function UserGuidePage() {
  return (
    <div className="user-guide">
      <aside className="user-guide-sidebar">
        <div className="user-guide-sidebar-title">Mục lục hướng dẫn</div>
        <nav className="user-guide-sidebar-nav">
          {USER_GUIDE_ITEMS.map((g) => (
            <NavLink
              key={g.key}
              to={g.path}
              className={({ isActive }) =>
                `user-guide-sidebar-link${isActive ? " user-guide-sidebar-link--active" : ""}`
              }
            >
              <div className="user-guide-sidebar-link-label">{g.label}</div>
              <div className="user-guide-sidebar-link-desc">{g.description}</div>
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="user-guide-content">
        <Routes>
          <Route index element={<Navigate to="quan-tri-dong-tien" replace />} />
          <Route path="quan-tri-dong-tien" element={<CashflowGuide />} />
          <Route path="cong-no" element={<DebtGuide />} />
          <Route path="du-bao-dong-tien" element={<ForecastGuide />} />
          <Route path="phan-tich-tai-chinh" element={<FinancialGuide />} />
          <Route path="marketing-analytics" element={<MarketingAnalyticsGuide />} />
          <Route path="ket-noi-csdl" element={<DatasourceSetupGuide />} />
        </Routes>
      </div>
    </div>
  );
}
