import { useCallback, useState } from "react";
import { FolderOpen, BarChart2, ListChecks, Layers, TrendingUp, ClipboardEdit, Boxes } from "lucide-react";
import { AppManagementTab } from "./AppManagementTab";
import { AppPerformanceTab } from "./AppPerformanceTab";
import { CampaignTab } from "./CampaignTab";
import { ExcelImportTab } from "./ExcelImportTab";
import { ForecastTab } from "./ForecastTab";
import { PerformanceEntryTab } from "./PerformanceEntryTab";
import { PortfolioTab } from "./PortfolioTab";
import { ScenarioTab } from "./ScenarioTab";
import { CurrencyToggle, type CurrencyMode } from "./components/currency";
import { useCan } from "../../lib/CurrentUserContext";

type Tab = "portfolio" | "performance" | "campaigns" | "scenarios" | "forecast" | "app-management" | "entry";
type EntryView = "manual" | "import";

const TABS: { key: Tab; label: string; icon: React.ReactNode }[] = [
  { key: "portfolio", label: "Tổng Quan Danh Mục", icon: <FolderOpen size={14} /> },
  { key: "performance", label: "Hiệu Suất App", icon: <BarChart2 size={14} /> },
  { key: "campaigns", label: "Đánh Giá Chiến Dịch", icon: <ListChecks size={14} /> },
  { key: "scenarios", label: "Kịch Bản", icon: <Layers size={14} /> },
  { key: "forecast", label: "Dự Báo", icon: <TrendingUp size={14} /> },
  { key: "app-management", label: "Quản Lý App", icon: <Boxes size={14} /> },
  { key: "entry", label: "Nhập Liệu", icon: <ClipboardEdit size={14} /> },
];

const CURRENT_YEAR = new Date().getFullYear();
const CURRENT_MONTH = new Date().getMonth() + 1;

export function MarketingPage() {
  const canEdit = useCan("marketing.edit");
  // "Nhập Liệu" is a pure data-entry surface — hide it entirely for view-only users.
  const tabs = canEdit ? TABS : TABS.filter((t) => t.key !== "entry");
  const [activeTab, setActiveTab] = useState<Tab>("portfolio");
  const [entryView, setEntryView] = useState<EntryView>("manual");
  const [portfolioYear, setPortfolioYear] = useState(CURRENT_YEAR);
  const [portfolioMonth, setPortfolioMonth] = useState(CURRENT_MONTH);
  const [portfolioRefreshKey, setPortfolioRefreshKey] = useState(0);
  const [currency, setCurrency] = useState<CurrencyMode>("vnd");

  const handleDataSaved = useCallback(() => {
    setPortfolioRefreshKey((k) => k + 1);
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200 px-6">
        <div className="flex items-center justify-between pt-4 pb-0">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Marketing Analytics</h1>
            <p className="text-sm text-gray-500 mt-0.5">Phân tích hiệu suất danh mục app, chiến dịch và dự báo doanh thu</p>
          </div>
          <CurrencyToggle value={currency} onChange={setCurrency} />
        </div>
        <nav className="flex space-x-1 mt-4">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={[
                "flex items-center gap-1.5 px-4 py-3 text-sm font-medium border-b-2 transition-colors bg-transparent",
                activeTab === t.key
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300",
              ].join(" ")}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="p-6">
        {activeTab === "portfolio" && (
          <PortfolioTab
            year={portfolioYear}
            month={portfolioMonth}
            onYearChange={setPortfolioYear}
            onMonthChange={setPortfolioMonth}
            refreshKey={portfolioRefreshKey}
            currency={currency}
          />
        )}
        {activeTab === "performance" && <AppPerformanceTab currency={currency} />}
        {activeTab === "campaigns" && <CampaignTab currency={currency} />}
        {activeTab === "scenarios" && <ScenarioTab currency={currency} />}
        {activeTab === "forecast" && <ForecastTab currency={currency} />}
        {activeTab === "app-management" && <AppManagementTab />}
        {activeTab === "entry" && (
          <div className="flex flex-col gap-5">
            {/* Sub-toggle */}
            <div className="flex gap-2">
              <button
                onClick={() => setEntryView("manual")}
                style={entryView === "manual"
                  ? { background: "#2563eb", color: "#fff", height: "auto" }
                  : { background: "#fff", color: "#374151", border: "1px solid #d1d5db", height: "auto" }}
                className="px-4 py-2 text-sm font-medium rounded-lg transition-colors"
              >
                Nhập tay theo tháng
              </button>
              <button
                onClick={() => setEntryView("import")}
                style={entryView === "import"
                  ? { background: "#2563eb", color: "#fff", height: "auto" }
                  : { background: "#fff", color: "#126c57", border: "1px solid #126c57", height: "auto" }}
                className="px-4 py-2 text-sm font-medium rounded-lg transition-colors"
              >
                Import Excel / CSV
              </button>
            </div>
            {entryView === "manual"
              ? <PerformanceEntryTab onDataSaved={handleDataSaved} currency={currency} />
              : <ExcelImportTab onDataSaved={handleDataSaved} currency={currency} />}
          </div>
        )}
      </div>
    </div>
  );
}
