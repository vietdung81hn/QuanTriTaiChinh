import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { deleteReport, listReports } from "./api";
import type { ReportListItem } from "./reportTypes";

const CELL: React.CSSProperties = { padding: "8px 12px", borderBottom: "1px solid #eee", fontSize: 13 };
const TH: React.CSSProperties = { ...CELL, fontWeight: 600, background: "#f5f5f5", textAlign: "left" };

export function ReportsListPage() {
  const navigate = useNavigate();
  const [reports, setReports] = useState<ReportListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    listReports()
      .then(setReports)
      .catch((e) => setError(e?.message ?? "Lỗi tải danh sách"))
      .finally(() => setLoading(false));
  }, []);

  async function handleDelete(r: ReportListItem) {
    if (!window.confirm(`Xóa mẫu "${r.name}"? Hành động này không thể hoàn tác.`)) return;
    setDeleting(r.id);
    setError(null);
    try {
      await deleteReport(r.id);
      setReports((prev) => prev.filter((x) => x.id !== r.id));
    } catch (e: any) {
      setError(e?.message ?? "Lỗi xóa mẫu");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="cashflow-page">
      <div className="module-header">
        <div>
          <h1 className="module-header-title">Quản lý mẫu báo cáo</h1>
          <p className="module-header-sub">Tạo, chỉnh sửa và xóa các mẫu báo cáo lưới</p>
        </div>
        <button className="btn-primary" onClick={() => navigate("/bao-cao/builder/new")}>
          + Tạo mẫu mới
        </button>
      </div>

      {error && (
        <div style={{ color: "#c00", padding: "8px 0", marginBottom: 8 }}>{error}</div>
      )}

      {loading ? (
        <div className="loading">Đang tải…</div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", background: "#fff" }}>
            <thead>
              <tr>
                <th style={TH}>Tên mẫu</th>
                <th style={TH}>Key</th>
                <th style={TH}>Phạm vi</th>
                <th style={TH}>Quyền xem</th>
                <th style={{ ...TH, textAlign: "center", width: 60 }}>Ver</th>
                <th style={{ ...TH, width: 130 }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {reports.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ ...CELL, textAlign: "center", color: "#888", padding: 32 }}>
                    Chưa có mẫu báo cáo nào. Nhấn "+ Tạo mẫu mới" để bắt đầu.
                  </td>
                </tr>
              )}
              {reports.map((r) => (
                <tr key={r.id} style={{ background: "#fff" }}>
                  <td style={CELL}>{r.name}</td>
                  <td style={CELL}>
                    <code style={{ fontSize: 12, background: "#f0f0f0", padding: "1px 5px", borderRadius: 3 }}>
                      {r.key}
                    </code>
                  </td>
                  <td style={CELL}>{r.scope === "global" ? "Toàn hệ thống" : "Tenant"}</td>
                  <td style={CELL}>
                    <code style={{ fontSize: 12, background: "#f0f0f0", padding: "1px 5px", borderRadius: 3 }}>
                      {r.required_permission}
                    </code>
                  </td>
                  <td style={{ ...CELL, textAlign: "center" }}>{r.version}</td>
                  <td style={CELL}>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        className="btn-secondary"
                        style={{ fontSize: 12, padding: "3px 10px" }}
                        onClick={() => navigate(`/bao-cao/builder/${r.id}`)}
                      >
                        Sửa
                      </button>
                      <button
                        className="btn-secondary"
                        style={{ fontSize: 12, padding: "3px 10px", color: "#c00", borderColor: "#c00" }}
                        disabled={!!deleting}
                        onClick={() => handleDelete(r)}
                      >
                        {deleting === r.id ? "…" : "Xóa"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
