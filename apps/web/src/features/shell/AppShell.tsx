import { ReactNode, useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  BarChart2,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Database,
  FileText,
  HelpCircle,
  Key,
  Landmark,
  LayoutDashboard,
  LineChart,
  LogOut,
  Menu,
  PieChart,
  Server,
  Shield,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useMutation } from "@tanstack/react-query";

import { changePassword, CurrentUser, listTenants, selectTenantContext, Tenant } from "../../lib/api";
import { CurrentUserContext } from "../../lib/CurrentUserContext";
import { TenantContext } from "../../lib/TenantContext";
import { PageContext, PageContextValue } from "../../lib/PageContext";
import { UsersPage } from "../../pages/users/UsersPage";
import { AdminConsolePage } from "../admin/AdminConsolePage";
import { AIDrawer } from "../ai-assistant/AIDrawer";
import { DatasourceSettings } from "../datasources/DatasourceSettings";
import { LLMSettings } from "../datasources/LLMSettings";
import { ReportNavigation } from "../reports/ReportNavigation";
import { USER_GUIDE_ITEMS } from "../../pages/user-guide/guides";

const REPORT_BY_PATH: { prefix: string; report: string }[] = [
  { prefix: "/cashflow", report: "cashflow" },
  { prefix: "/debt", report: "debt" },
  { prefix: "/du-bao", report: "forecast" },
  { prefix: "/phan-tich", report: "financial" },
  { prefix: "/bao-cao-tai-chinh", report: "financial_statements" },
  { prefix: "/marketing", report: "marketing" },
];

type NavItem = {
  to: string;
  label: string;
  icon: ReactNode;
  disabled?: boolean;
  match?: string;
  requiredAny?: string[];
  internalOnly?: boolean;
};

const KINH_DOANH: NavItem[] = [
  { to: "/cashflow", label: "Quản Trị Dòng Tiền", icon: <TrendingUp size={15} />, match: "/cashflow" },
  { to: "/debt", label: "Công Nợ", icon: <FileText size={15} />, match: "/debt" },
  { to: "/du-bao", label: "Dự báo dòng tiền", icon: <BarChart2 size={15} />, match: "/du-bao" },
  { to: "/phan-tich", label: "Phân tích tài chính", icon: <LineChart size={15} />, match: "/phan-tich" },
  {
    to: "/bao-cao-tai-chinh",
    label: "Báo cáo tài chính",
    icon: <Landmark size={15} />,
    match: "/bao-cao-tai-chinh",
    requiredAny: ["financial_statements.view"],
  },
  { to: "/marketing", label: "Marketing Analytics", icon: <PieChart size={15} />, match: "/marketing" },
];

const QUAN_TRI: NavItem[] = [
  { to: "/quan-tri", label: "Bảng Điều Khiển", icon: <LayoutDashboard size={15} />, match: "/quan-tri", internalOnly: true },
  { to: "/users", label: "Quản Lý Quyền", icon: <Shield size={15} />, match: "/users" },
  { to: "/cau-hinh", label: "Cấu Hình", icon: <Database size={15} />, match: "/cau-hinh", requiredAny: ["admin.datasource.manage", "ai_analysis.configure"] },
  { to: "/huong-dan-trien-khai", label: "Hướng Dẫn Triển Khai", icon: <Server size={15} />, match: "/huong-dan-trien-khai", internalOnly: true },
  { to: "/ho-tro", label: "Bản Quyền và Hỗ Trợ", icon: <HelpCircle size={15} />, disabled: true },
];

function GuideSubmenu({ currentPath, collapsed }: { currentPath: string; collapsed: boolean }) {
  const isOnGuideRoute = currentPath.startsWith("/huong-dan");
  const [open, setOpen] = useState(isOnGuideRoute);

  useEffect(() => {
    if (isOnGuideRoute) setOpen(true);
  }, [isOnGuideRoute]);

  return (
    <div className="sidebar-submenu">
      <button
        type="button"
        className={`sidebar-nav-item sidebar-submenu-toggle${isOnGuideRoute ? " sidebar-nav-item--active" : ""}`}
        onClick={() => setOpen((v) => !v)}
        title="Hướng dẫn sử dụng"
      >
        <BookOpen size={15} />
        <span className="sidebar-nav-label">Hướng dẫn sử dụng</span>
        {!collapsed && (
          <ChevronDown
            size={13}
            className={`sidebar-submenu-chevron${open ? " sidebar-submenu-chevron--open" : ""}`}
          />
        )}
      </button>
      {open && !collapsed && (
        <div className="sidebar-submenu-list">
          {USER_GUIDE_ITEMS.map((g) => {
            const active = currentPath === g.path;
            return (
              <Link
                key={g.path}
                to={g.path}
                className={`sidebar-submenu-item${active ? " sidebar-submenu-item--active" : ""}`}
              >
                {g.label}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function canAccessNavItem(user: CurrentUser, item: NavItem): boolean {
  if (item.internalOnly) return user.is_internal_admin;
  if (!item.requiredAny?.length) return true;
  if (user.is_internal_admin) return true;
  return item.requiredAny.some((permission) => user.permissions.includes(permission));
}

function SidebarNav({ items, currentPath, user }: { items: NavItem[]; currentPath: string; user: CurrentUser }) {
  return (
    <nav className="sidebar-nav">
      {items.filter((item) => canAccessNavItem(user, item)).map((item) => {
        const isActive = item.match ? currentPath.startsWith(item.match) : false;
        if (item.disabled) {
          return (
            <span key={item.to} className="sidebar-nav-item sidebar-nav-item--disabled" title={item.label}>
              {item.icon}
              <span className="sidebar-nav-label">{item.label}</span>
            </span>
          );
        }
        return (
          <Link
            key={item.to}
            to={item.to}
            title={item.label}
            className={`sidebar-nav-item${isActive ? " sidebar-nav-item--active" : ""}`}
          >
            {item.icon}
            <span className="sidebar-nav-label">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

type Props = {
  user: CurrentUser;
  onLogout: () => void;
  children?: ReactNode;
};

export function AppShell({ user, onLogout, children }: Props) {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [confirmedTenant, setConfirmedTenant] = useState(user.tenant_id ?? "");
  const [selectValue, setSelectValue] = useState(user.tenant_id ?? "");
  const [tenantStatus, setTenantStatus] = useState<"idle" | "loading" | "error">("idle");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => typeof window !== "undefined" && window.innerWidth <= 1024,
  );
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== "undefined" && window.innerWidth <= 768,
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [pageCtx, setPageCtx] = useState<PageContextValue>(null);
  const [charts, setCharts] = useState<Record<string, unknown>>({});

  const registerChart = useCallback((key: string, data: unknown) => {
    setCharts((prev) => ({ ...prev, [key]: data }));
  }, []);

  const unregisterChart = useCallback((key: string) => {
    setCharts((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);
  const [cauHinhTab, setCauHinhTab] = useState<"datasource" | "ai">("datasource");
  const [showChangePw, setShowChangePw] = useState(false);
  const [curPass, setCurPass] = useState("");
  const [newPass, setNewPass] = useState("");

  const changePwMutation = useMutation({
    mutationFn: () => changePassword({ current_password: curPass, new_password: newPass }),
    onSuccess: () => { setShowChangePw(false); setCurPass(""); setNewPass(""); },
  });

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1024px)");
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setSidebarCollapsed(true);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Mobile (≤768px): chuyển sidebar sang chế độ drawer; thoát mobile thì đóng drawer.
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const onChange = (e: MediaQueryListEvent) => {
      setIsMobile(e.matches);
      if (!e.matches) setMobileNavOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const location = useLocation();
  const path = location.pathname;
  const isCashflow = path.startsWith("/cashflow");
  const isDebt = path.startsWith("/debt");
  const isForecast = path.startsWith("/du-bao");
  const isFinancial = path.startsWith("/phan-tich");
  const isFinancialStatements = path.startsWith("/bao-cao-tai-chinh");
  const isMarketing = path.startsWith("/marketing");
  const isUsers = path.startsWith("/users");
  const canManageDatasource = user.is_internal_admin || user.permissions.includes("admin.datasource.manage");
  const isQuanTri = path.startsWith("/quan-tri");
  const isCauHinh = path.startsWith("/cau-hinh");
  const isUserGuide = path.startsWith("/huong-dan/") || path === "/huong-dan";
  const isDeploymentGuide = path.startsWith("/huong-dan-trien-khai");

  // Điều hướng tới trang khác → đóng drawer mobile.
  useEffect(() => {
    setMobileNavOpen(false);
  }, [path]);

  // Khi drawer mobile mở: Esc để đóng + khóa cuộn nền.
  useEffect(() => {
    if (!(isMobile && mobileNavOpen)) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileNavOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.classList.add("body-scroll-lock");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("body-scroll-lock");
    };
  }, [isMobile, mobileNavOpen]);

  useEffect(() => {
    if (!user.is_internal_admin) return;
    listTenants()
      .then(setTenants)
      .catch(() => {});
  }, [user.is_internal_admin]);

  function handleTenantChange(value: string) {
    setSelectValue(value);
    if (!value) return;
    setTenantStatus("loading");
    selectTenantContext(value)
      .then(() => {
        setConfirmedTenant(value);
        setTenantStatus("idle");
      })
      .catch(() => {
        setSelectValue(confirmedTenant);
        setTenantStatus("error");
      });
  }

  function handleTenantCreated(newTenantId: string, newTenantName: string) {
    setTenants((prev) => [
      ...prev,
      { id: newTenantId, name: newTenantName, slug: "", status: "active", allow_tenant_user_management: false, mfa_required_for_admin: false },
    ]);
    handleTenantChange(newTenantId);
  }

  const confirmedTenantName = tenants.find((t) => t.id === confirmedTenant)?.name ?? "";
  const avatarLetter = (user.full_name || user.email).charAt(0).toUpperCase();

  const derivedReport = REPORT_BY_PATH.find((r) => path.startsWith(r.prefix))?.report;
  const hasCharts = Object.keys(charts).length > 0;
  const drawerPageCtx: PageContextValue =
    pageCtx || derivedReport || hasCharts
      ? {
          ...(derivedReport ? { report: derivedReport } : {}),
          ...(pageCtx ?? {}),
          ...(hasCharts ? { charts } : {}),
        }
      : null;

  // Trên mobile dùng drawer (hiển thị đầy đủ nội dung), bỏ qua chế độ thu gọn desktop.
  const effectiveCollapsed = !isMobile && sidebarCollapsed;
  const shellClass =
    "shell" + (isMobile ? " shell--mobile" : sidebarCollapsed ? " shell--sidebar-collapsed" : "");
  const sidebarClass =
    "sidebar" +
    (isMobile ? " sidebar--mobile" : sidebarCollapsed ? " sidebar--collapsed" : "") +
    (isMobile && mobileNavOpen ? " sidebar--mobile-open" : "");

  return (
    <div className={shellClass}>
      {isMobile && mobileNavOpen && (
        <div className="sidebar-scrim" aria-hidden="true" onClick={() => setMobileNavOpen(false)} />
      )}
      <aside id="app-sidebar" className={sidebarClass}>
        {/* Logo + toggle */}
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">Q</div>
          <span className="sidebar-logo-text">QTTC</span>
          <button
            className="sidebar-toggle"
            onClick={() => setSidebarCollapsed((c) => !c)}
            title={sidebarCollapsed ? "Mở sidebar" : "Thu sidebar"}
          >
            {sidebarCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        </div>

        {/* KINH DOANH */}
        <div className="sidebar-section">
          <div className="sidebar-section-label">KINH DOANH</div>
          <SidebarNav items={KINH_DOANH} currentPath={path} user={user} />
        </div>

        {/* QUẢN TRỊ */}
        <div className="sidebar-section">
          <div className="sidebar-section-label">QUẢN TRỊ</div>
          <SidebarNav items={QUAN_TRI} currentPath={path} user={user} />
        </div>

        {/* HƯỚNG DẪN */}
        <div className="sidebar-section">
          <div className="sidebar-section-label">HƯỚNG DẪN</div>
          <GuideSubmenu currentPath={path} collapsed={effectiveCollapsed} />
        </div>

        <div className="sidebar-spacer" />

        {/* Tenant selector (internal admin only) */}
        {user.is_internal_admin && (
          <div className="sidebar-tenant">
            <div className="sidebar-tenant-label">
              TENANT {tenantStatus === "loading" ? "— đang cập nhật..." : tenantStatus === "error" ? "— lỗi" : ""}
            </div>
            <select
              value={selectValue}
              onChange={(e) => handleTenantChange(e.target.value)}
              className="sidebar-tenant-select"
            >
              <option value="">Chọn tenant...</option>
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* User profile */}
        <div className="sidebar-user">
          <div className="sidebar-avatar">{avatarLetter}</div>
          <div className="sidebar-user-info">
            <div className="sidebar-user-name">{user.full_name}</div>
            <div className="sidebar-user-role">
              {user.is_internal_admin
                ? "Quản trị hệ thống"
                : confirmedTenantName || "Người dùng"}
            </div>
          </div>
        </div>
        {showChangePw ? (
          <form
            className="sidebar-change-pw"
            onSubmit={(e) => { e.preventDefault(); changePwMutation.mutate(); }}
          >
            <input
              type="password"
              placeholder="Mật khẩu hiện tại"
              value={curPass}
              onChange={(e) => setCurPass(e.target.value)}
              disabled={changePwMutation.isPending}
            />
            <input
              type="password"
              placeholder="Mật khẩu mới (tối thiểu 12 ký tự)"
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              minLength={12}
              disabled={changePwMutation.isPending}
            />
            <div className="sidebar-change-pw-actions">
              <button type="submit" disabled={changePwMutation.isPending || !curPass || newPass.length < 12}>
                {changePwMutation.isPending ? "Đang lưu..." : "Lưu"}
              </button>
              <button type="button" onClick={() => { setShowChangePw(false); setCurPass(""); setNewPass(""); }}>
                Hủy
              </button>
            </div>
            {changePwMutation.isError && (
              <div className="sidebar-change-pw-error">Mật khẩu hiện tại không đúng.</div>
            )}
          </form>
        ) : (
          <button className="sidebar-change-pw-btn" type="button" onClick={() => setShowChangePw(true)}>
            <Key size={13} />
            <span className="sidebar-nav-label">Đổi mật khẩu</span>
          </button>
        )}
        <button className="sidebar-logout" onClick={onLogout} title="Đăng xuất">
          <LogOut size={14} />
          <span className="sidebar-nav-label">Đăng xuất</span>
        </button>
      </aside>

      <main className="content">
        {isMobile && (
          <div className="mobile-topbar">
            <button
              className="mobile-topbar-burger"
              type="button"
              aria-label={mobileNavOpen ? "Đóng menu điều hướng" : "Mở menu điều hướng"}
              aria-expanded={mobileNavOpen}
              aria-controls="app-sidebar"
              onClick={() => setMobileNavOpen((v) => !v)}
            >
              <Menu size={22} />
            </button>
            <span className="mobile-topbar-title">QTTC</span>
          </div>
        )}
        <CurrentUserContext.Provider value={user}>
        <TenantContext.Provider value={confirmedTenant}>
        <PageContext.Provider value={{ context: pageCtx, setContext: setPageCtx, charts, registerChart, unregisterChart }}>
        {isUserGuide || isDeploymentGuide ? (
          children
        ) : (isCashflow || isDebt || isForecast || isFinancial || isFinancialStatements || isMarketing) ? (
          user.is_internal_admin && !confirmedTenant ? (
            <div className="tenant-prompt">Vui lòng chọn tenant trong sidebar để xem dữ liệu.</div>
          ) : (
            children
          )
        ) : isQuanTri ? (
          <div style={{ padding: 24 }}>
            <AdminConsolePage user={user} />
          </div>
        ) : isUsers ? (
          <UsersPage tenantId={confirmedTenant} currentUser={user} />
        ) : isCauHinh ? (
          <div style={{ padding: 24 }}>
            <div className="cau-hinh-tabs">
              <button
                className={`cashflow-tab-btn${cauHinhTab === "datasource" ? " active" : ""}`}
                onClick={() => setCauHinhTab("datasource")}
              >
                Nguồn dữ liệu
              </button>
              <button
                className={`cashflow-tab-btn${cauHinhTab === "ai" ? " active" : ""}`}
                onClick={() => setCauHinhTab("ai")}
              >
                Trợ lý AI
              </button>
            </div>
            {cauHinhTab === "datasource" ? (
              <DatasourceSettings tenantId={confirmedTenant} onTenantCreated={handleTenantCreated} canManage={canManageDatasource} />
            ) : (
              <LLMSettings tenantId={confirmedTenant || undefined} />
            )}
          </div>
        ) : (
          <div className="default-grid">
            <ReportNavigation tenantId={confirmedTenant} />
            <DatasourceSettings tenantId={confirmedTenant} onTenantCreated={handleTenantCreated} canManage={canManageDatasource} />
          </div>
        )}

        {!aiOpen && (
          <button className="ai-fab" title="Trợ lý AI" onClick={() => setAiOpen(true)}>
            <Sparkles size={18} />
          </button>
        )}
        <AIDrawer
          open={aiOpen}
          onClose={() => setAiOpen(false)}
          tenantId={confirmedTenant || undefined}
          pageContext={drawerPageCtx}
        />
        </PageContext.Provider>
        </TenantContext.Provider>
        </CurrentUserContext.Provider>
      </main>
    </div>
  );
}
