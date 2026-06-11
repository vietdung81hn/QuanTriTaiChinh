import { useState } from "react";

import { CurrentUser } from "../../lib/api";
import { AuditTab } from "./AuditTab";
import { ErrorLogTab } from "./ErrorLogTab";
import { HealthTab } from "./HealthTab";
import { OverviewTab } from "./OverviewTab";
import { SessionsTab } from "./SessionsTab";
import { TenantsTab } from "./TenantsTab";

type Tab = "overview" | "tenants" | "audit" | "sessions" | "health" | "errors";

const TABS: { key: Tab; label: string }[] = [
  { key: "overview", label: "Tổng quan" },
  { key: "tenants", label: "Quản lý Tenant" },
  { key: "audit", label: "Nhật ký kiểm toán" },
  { key: "sessions", label: "Phiên & Bảo mật" },
  { key: "health", label: "Tình trạng Server" },
  { key: "errors", label: "Log ghi nhận lỗi" },
];

export function AdminConsolePage({ user }: { user: CurrentUser }) {
  const [tab, setTab] = useState<Tab>("overview");

  if (!user.is_internal_admin) {
    return <div className="notice">Trang này chỉ dành cho quản trị viên hệ thống.</div>;
  }

  return (
    <div className="admin-console">
      <div className="module-header">
        <div>
          <div className="module-header-title">Bảng điều khiển Quản trị</div>
          <div className="module-header-sub">Giám sát toàn hệ thống: tenant, hoạt động, phiên đăng nhập và lỗi vận hành.</div>
        </div>
      </div>

      <div className="cau-hinh-tabs">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`cashflow-tab-btn${tab === t.key ? " active" : ""}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && <OverviewTab onJumpAudit={() => setTab("audit")} />}
      {tab === "tenants" && <TenantsTab />}
      {tab === "audit" && <AuditTab />}
      {tab === "sessions" && <SessionsTab />}
      {tab === "health" && <HealthTab />}
      {tab === "errors" && <ErrorLogTab />}
    </div>
  );
}
