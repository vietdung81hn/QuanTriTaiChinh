import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";

import { createTenant, listTenants, Tenant, updateTenant } from "../../lib/api";

export function TenantsTab() {
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");

  const tenantsQuery = useQuery({ queryKey: ["admin-tenants"], queryFn: listTenants });
  const tenants = tenantsQuery.data ?? [];

  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-tenants"] });

  const patch = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof updateTenant>[1] }) =>
      updateTenant(id, payload),
    onSuccess: refresh,
  });

  const add = useMutation({
    mutationFn: () => createTenant(newName.trim()),
    onSuccess: () => {
      setShowCreate(false);
      setNewName("");
      refresh();
    },
  });

  if (tenantsQuery.isLoading) return <div className="loading">Đang tải danh sách tenant...</div>;
  if (tenantsQuery.isError) return <div className="error">Không tải được danh sách tenant.</div>;

  return (
    <div className="admin-tenants">
      <div className="admin-toolbar">
        {showCreate ? (
          <form className="admin-inline-form" onSubmit={(e) => { e.preventDefault(); if (newName.trim()) add.mutate(); }}>
            <input
              autoFocus
              placeholder="Tên tenant mới"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              disabled={add.isPending}
            />
            <button type="submit" disabled={add.isPending || !newName.trim()}>
              {add.isPending ? "Đang tạo..." : "Tạo"}
            </button>
            <button type="button" onClick={() => { setShowCreate(false); setNewName(""); }} disabled={add.isPending}>
              Hủy
            </button>
          </form>
        ) : (
          <button type="button" className="admin-add-btn" onClick={() => setShowCreate(true)}>
            <Plus size={14} /> Thêm tenant
          </button>
        )}
      </div>
      {add.isError && <div className="error">Tạo tenant thất bại. Tên/slug có thể đã tồn tại.</div>}
      {patch.isError && <div className="error">Cập nhật tenant thất bại.</div>}

      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Tên</th>
              <th>Slug</th>
              <th>Trạng thái</th>
              <th>MFA bắt buộc</th>
              <th>Tenant tự quản user</th>
            </tr>
          </thead>
          <tbody>
            {tenants.length === 0 && (
              <tr><td colSpan={5} className="table-empty">Chưa có tenant nào.</td></tr>
            )}
            {tenants.map((t: Tenant) => (
              <tr key={t.id}>
                <td>{t.name}</td>
                <td>{t.slug}</td>
                <td>
                  <select
                    className="role-select"
                    value={t.status}
                    disabled={patch.isPending}
                    onChange={(e) => patch.mutate({ id: t.id, payload: { status: e.target.value } })}
                  >
                    <option value="active">Hoạt động</option>
                    <option value="suspended">Tạm dừng</option>
                  </select>
                </td>
                <td>
                  <input
                    type="checkbox"
                    checked={t.mfa_required_for_admin}
                    disabled={patch.isPending}
                    onChange={(e) => patch.mutate({ id: t.id, payload: { mfa_required_for_admin: e.target.checked } })}
                  />
                </td>
                <td>
                  <input
                    type="checkbox"
                    checked={t.allow_tenant_user_management}
                    disabled={patch.isPending}
                    onChange={(e) => patch.mutate({ id: t.id, payload: { allow_tenant_user_management: e.target.checked } })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
