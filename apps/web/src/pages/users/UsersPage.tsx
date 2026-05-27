import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { assignRole, listRoles, listUsers, removeRole } from "../../lib/api";

export function UsersPage({ tenantId }: { tenantId: string }) {
  const qc = useQueryClient();

  const { data: users = [], isLoading } = useQuery({
    queryKey: ["users", tenantId],
    queryFn: () => listUsers(tenantId || undefined),
    enabled: !!tenantId,
  });

  const { data: roles = [] } = useQuery({
    queryKey: ["roles", tenantId],
    queryFn: () => listRoles(tenantId || undefined),
    enabled: !!tenantId,
  });

  const tenantAdminRole = roles.find((r) => r.key === "tenant_admin");

  const assign = useMutation({
    mutationFn: ({ userId, roleId }: { userId: string; roleId: string }) =>
      assignRole(userId, roleId, tenantId || undefined),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["users", tenantId] }),
  });

  const revoke = useMutation({
    mutationFn: ({ userId, roleId }: { userId: string; roleId: string }) =>
      removeRole(userId, roleId, tenantId || undefined),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["users", tenantId] }),
  });

  if (!tenantId) {
    return <div className="notice">Vui lòng chọn tenant để xem users.</div>;
  }

  if (isLoading) return <div className="loading">Đang tải...</div>;

  const isBusy = assign.isPending || revoke.isPending;

  return (
    <div className="users-page">
      <h2>Quản Lý Quyền</h2>

      {(assign.isError || revoke.isError) && (
        <div className="error" style={{ marginBottom: "12px" }}>
          Có lỗi xảy ra. Vui lòng thử lại.
        </div>
      )}

      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Email</th>
              <th>Họ tên</th>
              <th>Loại</th>
              <th>Roles</th>
              <th>Hành động</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 && (
              <tr>
                <td colSpan={5} className="table-empty">
                  Chưa có user nào trong tenant này.
                </td>
              </tr>
            )}
            {users.map((user) => {
              const hasTenantAdmin = user.roles.some((r) => r.key === "tenant_admin");
              return (
                <tr key={user.id}>
                  <td>{user.email}</td>
                  <td>{user.full_name}</td>
                  <td>
                    {user.is_internal_admin ? "Quản trị hệ thống" : user.is_tenant_admin ? "Quản trị tenant" : "Người dùng"}
                  </td>
                  <td>
                    {user.roles.length > 0
                      ? user.roles.map((r) => (
                          <span key={r.id} className="role-badge">{r.name}</span>
                        ))
                      : "—"}
                  </td>
                  <td>
                    {tenantAdminRole && !user.is_internal_admin && (
                      hasTenantAdmin ? (
                        <button
                          disabled={isBusy}
                          onClick={() => revoke.mutate({ userId: user.id, roleId: tenantAdminRole.id })}
                          style={{ background: "#fdecea", color: "#c0392b", border: "1px solid #f5c6c6", fontSize: 12, padding: "3px 10px", height: "auto" }}
                        >
                          Gỡ quyền
                        </button>
                      ) : (
                        <button
                          disabled={isBusy}
                          onClick={() => assign.mutate({ userId: user.id, roleId: tenantAdminRole.id })}
                          style={{ background: "#e8f8f0", color: "#126c57", border: "1px solid #b2dfce", fontSize: 12, padding: "3px 10px", height: "auto" }}
                        >
                          Gán quyền
                        </button>
                      )
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
