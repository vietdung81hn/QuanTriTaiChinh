import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import { AuthFlow } from "./features/auth/AuthFlow";
import { AppShell } from "./features/shell/AppShell";
import { CurrentUser, logout, me } from "./lib/api";

const CashflowPage = lazy(() =>
  import("./pages/cashflow/CashflowPage").then((m) => ({ default: m.CashflowPage }))
);

const DebtPage = lazy(() =>
  import("./pages/debt/DebtPage").then((m) => ({ default: m.DebtPage }))
);

const ForecastPage = lazy(() =>
  import("./pages/forecast/ForecastPage").then((m) => ({ default: m.ForecastPage }))
);

const FinancialAnalysisPage = lazy(() =>
  import("./pages/financial/FinancialAnalysisPage").then((m) => ({ default: m.FinancialAnalysisPage }))
);

const FinancialStatementsPage = lazy(() =>
  import("./pages/financial-statements/FinancialStatementsPage").then((m) => ({ default: m.FinancialStatementsPage }))
);

const MarketingPage = lazy(() =>
  import("./pages/marketing/MarketingPage").then((m) => ({ default: m.MarketingPage }))
);

const UserGuidePage = lazy(() =>
  import("./pages/user-guide/UserGuidePage").then((m) => ({ default: m.UserGuidePage }))
);

export function App() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    function handleUnauthorized() {
      setUser(null);
    }
    window.addEventListener("auth:unauthorized", handleUnauthorized);
    me()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
    return () => window.removeEventListener("auth:unauthorized", handleUnauthorized);
  }, []);

  if (loading) return <div className="loading">Data Loading</div>;
  if (!user) return <AuthFlow onAuthenticated={setUser} />;

  async function handleLogout() {
    await logout().catch(() => {});
    setUser(null);
  }

  return (
    <BrowserRouter>
      <AppShell user={user} onLogout={handleLogout}>
        <Routes>
          <Route
            path="/cashflow/*"
            element={
              <Suspense fallback={<div className="loading">Loading...</div>}>
                <CashflowPage />
              </Suspense>
            }
          />
          <Route
            path="/debt/*"
            element={
              <Suspense fallback={<div className="loading">Loading...</div>}>
                <DebtPage />
              </Suspense>
            }
          />
          <Route
            path="/du-bao/*"
            element={
              <Suspense fallback={<div className="loading">Loading...</div>}>
                <ForecastPage />
              </Suspense>
            }
          />
          <Route
            path="/phan-tich/*"
            element={
              <Suspense fallback={<div className="loading">Loading...</div>}>
                <FinancialAnalysisPage />
              </Suspense>
            }
          />
          <Route
            path="/bao-cao-tai-chinh/*"
            element={
              <Suspense fallback={<div className="loading">Loading...</div>}>
                <FinancialStatementsPage currentUser={user} />
              </Suspense>
            }
          />
          <Route
            path="/marketing/*"
            element={
              <Suspense fallback={<div className="loading">Loading...</div>}>
                <MarketingPage />
              </Suspense>
            }
          />
          <Route
            path="/huong-dan/*"
            element={
              <Suspense fallback={<div className="loading">Loading...</div>}>
                <UserGuidePage currentUser={user} />
              </Suspense>
            }
          />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}
