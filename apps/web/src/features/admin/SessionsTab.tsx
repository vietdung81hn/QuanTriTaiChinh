import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { listSessions, revokeSession } from "../../lib/api";
import { fmtDateTime } from "./labels";

export function SessionsTab() {
  const qc = useQueryClient();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-sessions"],
    queryFn: listSessions,
  });

  const revoke = useMutation({
    mutationFn: (familyId: string) => revokeSession(familyId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-sessions"] }),
  });

  const sessions = data ?? [];

  if (isLoading) return <div className="loading">Đang tải phiên đăng nhập...</div>;
  if (isError) return <div className="error">Không tải được danh sách phiên.</div>;

  return (
    <div className="admin-sessions">
      {revoke.isError && <div className="error">Thu hồi phiên thất bại.</div>}
      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Người dùng</th>
              <th>Tenant</th>
              <th>Tạo lúc</th>
              <th>Hết hạn</th>
              <th>Hành động</th>
            </tr>
          </thead>
          <tbody>
            {sessions.length === 0 && (
              <tr><td colSpan={5} className="table-empty">Không có phiên đang hoạt động.</td></tr>
            )}
            {sessions.map((s) => (
              <tr key={s.family_id}>
                <td>{s.user_email ?? "—"}</td>
                <td>{s.tenant_name ?? "Hệ thống"}</td>
                <td>{fmtDateTime(s.created_at)}</td>
                <td>{fmtDateTime(s.expires_at)}</td>
                <td>
                  <button
                    type="button"
                    className="admin-revoke-btn"
                    disabled={revoke.isPending}
                    onClick={() => revoke.mutate(s.family_id)}
                  >
                    Thu hồi
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
