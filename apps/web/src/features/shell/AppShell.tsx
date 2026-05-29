import { ReactNode, useEffect, useState } from "react";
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
  LineChart,
  LogOut,
  PieChart,
  Shield,
  TrendingUp,
} from "lucide-react";

import { CurrentUser, listTenants, selectTenantContext, Tenant } from "../../lib/api";
import { TenantContext } from "../../lib/TenantContext";
import { UsersPage } from "../../pages/users/UsersPage";
import { DatasourceSettings } from "../datasources/DatasourceSettings";
import { ReportNavigation } from "../reports/ReportNavigation";
import { USER_GUIDE_ITEMS } from "../../pages/user-guide/guides";

type NavItem = {
  to: string;
  label: string;
  icon: ReactNode;
  disabled?: boolean;
  match?: string;
};

const KINH_DOANH: NavItem[] = [
  { to: "/cashflow", label: "Quản Trị Dòng Tiền", icon: <TrendingUp size={15} />, match: "/cashflow" },
  { to: "/debt", label: "Công Nợ", icon: <FileText size={15} />, match: "/debt" },
  { to: "/du-bao", label: "Dự báo dòng tiền", icon: <BarChart2 size={15} />, match: "/du-bao" },
  { to: "/phan-tich", label: "Phân tích tài chính", icon: <LineChart size={15} />, match: "/phan-tich" },
  { to: "/marketing", label: "Marketing Analytics", icon: <PieChart size={15} />, match: "/marketing" },
];

const QUAN_TRI: NavItem[] = [
  { to: "/users", label: "Quản Lý Quyền", icon: <Shield size={15} />, match: "/users" },
  { to: "/cau-hinh", label: "Cấu Hình", icon: <Database size={15} />, match: "/cau-hinh" },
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

function SidebarNav({ items, currentPath }: { items: NavItem[]; currentPath: string }) {
  return (
    <nav className="sidebar-nav">
      {items.map((item) => {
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

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1024px)");
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setSidebarCollapsed(true);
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
  const isMarketing = path.startsWith("/marketing");
  const isUsers = path.startsWith("/users");
  const isCauHinh = path.startsWith("/cau-hinh");
  const isUserGuide = path.startsWith("/huong-dan");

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

  return (
    <div className={`shell${sidebarCollapsed ? " shell--sidebar-collapsed" : ""}`}>
      <aside className={`sidebar${sidebarCollapsed ? " sidebar--collapsed" : ""}`}>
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
          <SidebarNav items={KINH_DOANH} currentPath={path} />
        </div>

        {/* QUẢN TRỊ */}
        <div className="sidebar-section">
          <div className="sidebar-section-label">QUẢN TRỊ</div>
          <SidebarNav items={QUAN_TRI} currentPath={path} />
        </div>

        {/* HƯỚNG DẪN */}
        <div className="sidebar-section">
          <div className="sidebar-section-label">HƯỚNG DẪN</div>
          <GuideSubmenu currentPath={path} collapsed={sidebarCollapsed} />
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
        <button className="sidebar-logout" onClick={onLogout} title="Đăng xuất">
          <LogOut size={14} />
          <span className="sidebar-nav-label">Đăng xuất</span>
        </button>
      </aside>

      <main className="content">
        <TenantContext.Provider value={confirmedTenant}>
        {isUserGuide ? (
          children
        ) : (isCashflow || isDebt || isForecast || isFinancial || isMarketing) ? (
          user.is_internal_admin && !confirmedTenant ? (
            <div className="tenant-prompt">Vui lòng chọn tenant trong sidebar để xem dữ liệu.</div>
          ) : (
            children
          )
        ) : isUsers ? (
          <UsersPage tenantId={confirmedTenant} />
        ) : isCauHinh ? (
          <div style={{ padding: 24 }}>
            <DatasourceSettings tenantId={confirmedTenant} onTenantCreated={handleTenantCreated} />
          </div>
        ) : (
          <div className="default-grid">
            <ReportNavigation tenantId={confirmedTenant} />
            <DatasourceSettings tenantId={confirmedTenant} onTenantCreated={handleTenantCreated} />
          </div>
        )}
        </TenantContext.Provider>
      </main>
    </div>
  );
}
