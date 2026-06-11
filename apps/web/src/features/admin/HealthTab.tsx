import { useMutation, useQuery } from "@tanstack/react-query";
import { Activity, Database, AlertTriangle, Clock } from "lucide-react";

import { checkDatasourcesHealth, getHealth } from "../../lib/api";

function fmtUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function HealthTab() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-health"],
    queryFn: getHealth,
    refetchInterval: 30000,
  });

  const dsCheck = useMutation({ mutationFn: checkDatasourcesHealth });

  if (isLoading) return <div className="loading">Đang tải tình trạng server...</div>;
  if (isError || !data) return <div className="error">Không tải được tình trạng server.</div>;

  return (
    <div className="admin-health">
      <div className="kpi-row kpi-row--4col">
        <div className="kpi-card">
          <div className="kpi-icon kpi-icon--inflow"><Clock size={18} /></div>
          <div>
            <div className="kpi-label">Uptime</div>
            <div className="kpi-value">{fmtUptime(data.uptime_seconds)}</div>
            <div className="admin-kpi-sub">phiên bản {data.version}</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className={`kpi-icon ${data.database_ok ? "kpi-icon--net" : "kpi-icon--outflow"}`}><Database size={18} /></div>
          <div>
            <div className="kpi-label">PostgreSQL</div>
            <div className="kpi-value">{data.database_ok ? "OK" : "Lỗi"}</div>
            <div className="admin-kpi-sub">{data.database_latency_ms != null ? `${data.database_latency_ms} ms` : "—"}</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon kpi-icon--net"><Activity size={18} /></div>
          <div>
            <div className="kpi-label">Lỗi 1h / 24h</div>
            <div className="kpi-value">{data.errors_1h} / {data.errors_24h}</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className={`kpi-icon ${data.errors_unresolved > 0 ? "kpi-icon--outflow" : "kpi-icon--inflow"}`}><AlertTriangle size={18} /></div>
          <div>
            <div className="kpi-label">Lỗi chưa xử lý</div>
            <div className="kpi-value">{data.errors_unresolved}</div>
          </div>
        </div>
      </div>

      <section className="admin-panel">
        <div className="admin-panel-head">
          <h3>Kết nối nguồn dữ liệu (SQL Server)</h3>
          <button
            type="button"
            className="admin-add-btn"
            disabled={dsCheck.isPending}
            onClick={() => dsCheck.mutate()}
          >
            {dsCheck.isPending ? "Đang kiểm tra..." : "Kiểm tra kết nối"}
          </button>
        </div>
        {dsCheck.isError && <div className="error">Kiểm tra kết nối thất bại.</div>}
        {dsCheck.data && dsCheck.data.length === 0 && (
          <div className="admin-empty">Không có nguồn dữ liệu active nào.</div>
        )}
        {dsCheck.data && dsCheck.data.length > 0 && (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tenant</th>
                  <th>Nguồn</th>
                  <th>Loại</th>
                  <th>Trạng thái</th>
                  <th>Độ trễ</th>
                  <th>Thông báo</th>
                </tr>
              </thead>
              <tbody>
                {dsCheck.data.map((d) => (
                  <tr key={d.datasource_id}>
                    <td>{d.tenant_name ?? "—"}</td>
                    <td>{d.datasource_name}</td>
                    <td>{d.connection_type}</td>
                    <td>
                      <span className={`admin-level-badge ${d.ok ? "admin-level--ok" : "admin-level--error"}`}>
                        {d.ok ? "Kết nối được" : "Lỗi"}
                      </span>
                    </td>
                    <td>{d.latency_ms != null ? `${d.latency_ms} ms` : "—"}</td>
                    <td className="admin-error-msg">{d.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!dsCheck.data && !dsCheck.isPending && (
          <div className="admin-empty">Bấm "Kiểm tra kết nối" để kiểm tra các nguồn dữ liệu đang hoạt động.</div>
        )}
      </section>
    </div>
  );
}
