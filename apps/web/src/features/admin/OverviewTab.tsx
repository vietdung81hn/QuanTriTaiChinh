import { useQuery } from "@tanstack/react-query";
import { Building2, Users, Database, ShieldCheck } from "lucide-react";

import { adminOverview } from "../../lib/api";
import { eventLabel, fmtDateTime } from "./labels";

export function OverviewTab({ onJumpAudit }: { onJumpAudit: () => void }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: adminOverview,
  });

  if (isLoading) return <div className="loading">Đang tải tổng quan...</div>;
  if (isError || !data) return <div className="error">Không tải được tổng quan hệ thống.</div>;

  return (
    <div className="admin-overview">
      <div className="kpi-row kpi-row--4col">
        <div className="kpi-card">
          <div className="kpi-icon kpi-icon--net"><Building2 size={18} /></div>
          <div>
            <div className="kpi-label">Tenant</div>
            <div className="kpi-value">{data.tenants_total}</div>
            <div className="admin-kpi-sub">{data.tenants_active} hoạt động · {data.tenants_suspended} tạm dừng</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon kpi-icon--inflow"><Users size={18} /></div>
          <div>
            <div className="kpi-label">Người dùng active</div>
            <div className="kpi-value">{data.users_active}</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon kpi-icon--net"><Database size={18} /></div>
          <div>
            <div className="kpi-label">Nguồn dữ liệu active</div>
            <div className="kpi-value">{data.datasources_active}</div>
            <div className="admin-kpi-sub">{data.tenants_with_active_datasource} tenant có kết nối</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon kpi-icon--outflow"><ShieldCheck size={18} /></div>
          <div>
            <div className="kpi-label">Tenant bật MFA</div>
            <div className="kpi-value">{data.tenants_mfa_required}</div>
          </div>
        </div>
      </div>

      <div className="admin-overview-cols">
        <section className="admin-panel">
          <h3>Hoạt động 24 giờ gần nhất</h3>
          {data.activity_24h.length === 0 ? (
            <div className="admin-empty">Không có hoạt động trong 24 giờ.</div>
          ) : (
            <ul className="admin-activity-list">
              {data.activity_24h.map((a) => (
                <li key={a.event_type}>
                  <span>{eventLabel(a.event_type)}</span>
                  <strong>{a.count}</strong>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="admin-panel">
          <div className="admin-panel-head">
            <h3>Sự kiện gần đây</h3>
            <button type="button" className="admin-link-btn" onClick={onJumpAudit}>Xem tất cả</button>
          </div>
          {data.recent_events.length === 0 ? (
            <div className="admin-empty">Chưa có sự kiện nào.</div>
          ) : (
            <ul className="admin-recent-list">
              {data.recent_events.map((e) => (
                <li key={e.id}>
                  <span className="admin-recent-event">{eventLabel(e.event_type)}</span>
                  <span className="admin-recent-meta">
                    {e.actor_email ?? "—"}{e.tenant_name ? ` · ${e.tenant_name}` : ""}
                  </span>
                  <span className="admin-recent-time">{fmtDateTime(e.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
