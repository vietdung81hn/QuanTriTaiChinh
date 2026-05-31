import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Lock, Plus, Save, Trash2 } from "lucide-react";

import {
  assignRole,
  createRole,
  createUser,
  CurrentUser,
  deleteRole,
  listPermissions,
  listRoles,
  listUsers,
  PermissionRead,
  removeRole,
  resetPassword,
  RoleRead,
  updateRole,
  updateUser,
  UserRead,
} from "../../lib/api";

const SYSTEM_TYPE_KEYS = ["tenant_admin", "manager", "accountant_operator", "viewer"];
const TYPE_LABELS: Record<string, string> = {
  tenant_admin: "Quản trị tenant",
  manager: "Quản lý",
  accountant_operator: "Kế toán/Vận hành",
  viewer: "Người xem",
};

function groupPermissions(permissions: PermissionRead[]) {
  return permissions.reduce<Record<string, PermissionRead[]>>((acc, permission) => {
    acc[permission.group] = acc[permission.group] ?? [];
    acc[permission.group].push(permission);
    return acc;
  }, {});
}

function userTypeKey(user: UserRead): string {
  return user.roles.find((role) => SYSTEM_TYPE_KEYS.includes(role.key))?.key ?? "";
}

function rolePermissionKeys(role: RoleRead | undefined): string[] {
  return role?.permissions?.map((permission) => permission.key) ?? [];
}

export function UsersPage({ tenantId, currentUser }: { tenantId: string; currentUser: CurrentUser }) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<"users" | "roles">("users");
  const [selectedRoleId, setSelectedRoleId] = useState<string>("");
  const [newRoleName, setNewRoleName] = useState("");
  const [draftName, setDraftName] = useState("");
  const [draftPermissions, setDraftPermissions] = useState<Set<string>>(new Set());
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserName, setNewUserName] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserIsTenantAdmin, setNewUserIsTenantAdmin] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [resetPwUserId, setResetPwUserId] = useState<string | null>(null);
  const [resetPwValue, setResetPwValue] = useState("");

  const isInternalAdmin = currentUser.is_internal_admin;
  const canManageUsers = isInternalAdmin || currentUser.permissions.includes("admin.users.manage");

  const usersQuery = useQuery({
    queryKey: ["users", tenantId],
    queryFn: () => listUsers(tenantId || undefined),
    enabled: !!tenantId,
  });

  const rolesQuery = useQuery({
    queryKey: ["roles", tenantId],
    queryFn: () => listRoles(tenantId || undefined, true),
    enabled: !!tenantId,
  });

  const permissionsQuery = useQuery({
    queryKey: ["permissions", tenantId],
    queryFn: () => listPermissions(tenantId || undefined),
    enabled: !!tenantId,
  });

  const users = usersQuery.data ?? [];
  const roles = rolesQuery.data ?? [];
  const permissions = permissionsQuery.data ?? [];
  const selectedRole = roles.find((role) => role.id === selectedRoleId);
  const editableRole = Boolean(selectedRole && !selectedRole.is_system && selectedRole.tenant_id && isInternalAdmin);
  const assignableTypeRoles = roles.filter((role) =>
    SYSTEM_TYPE_KEYS.includes(role.key) && (isInternalAdmin || role.key !== "tenant_admin")
  );
  const customRoles = roles.filter((role) => !SYSTEM_TYPE_KEYS.includes(role.key));
  const permissionGroups = useMemo(() => groupPermissions(permissions), [permissions]);

  useEffect(() => {
    if (!selectedRoleId && roles.length > 0) setSelectedRoleId(roles[0].id);
  }, [roles, selectedRoleId]);

  useEffect(() => {
    setDraftName(selectedRole?.name ?? "");
    setDraftPermissions(new Set(rolePermissionKeys(selectedRole)));
  }, [selectedRole]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["users", tenantId] });
    qc.invalidateQueries({ queryKey: ["roles", tenantId] });
  };

  const changeUserType = useMutation({
    mutationFn: async ({ user, roleKey }: { user: UserRead; roleKey: string }) => {
      const nextRole = roles.find((role) => role.key === roleKey);
      const currentTypeRoles = user.roles.filter((role) => SYSTEM_TYPE_KEYS.includes(role.key));
      await Promise.all(
        currentTypeRoles
          .filter((role) => role.key !== roleKey)
          .map((role) => removeRole(user.id, role.id, tenantId || undefined)),
      );
      if (nextRole && !user.roles.some((role) => role.id === nextRole.id)) {
        await assignRole(user.id, nextRole.id, tenantId || undefined);
      }
    },
    onSuccess: refresh,
  });

  const saveRole = useMutation({
    mutationFn: () => {
      if (!selectedRole) throw new Error("role_required");
      return updateRole(
        selectedRole.id,
        { name: draftName.trim(), permission_keys: Array.from(draftPermissions).sort() },
        tenantId || undefined,
      );
    },
    onSuccess: refresh,
  });

  const addRole = useMutation({
    mutationFn: () => createRole({ name: newRoleName.trim(), permission_keys: [] }, tenantId || undefined),
    onSuccess: (role) => {
      setNewRoleName("");
      setSelectedRoleId(role.id);
      refresh();
    },
  });

  const removeSelectedRole = useMutation({
    mutationFn: () => {
      if (!selectedRole) throw new Error("role_required");
      return deleteRole(selectedRole.id, tenantId || undefined);
    },
    onSuccess: () => {
      setSelectedRoleId("");
      refresh();
    },
  });

  const deactivateUser = useMutation({
    mutationFn: (user: UserRead) =>
      updateUser(user.id, { is_active: !user.is_active }, tenantId || undefined),
    onSuccess: refresh,
  });

  const renameUser = useMutation({
    mutationFn: (userId: string) =>
      updateUser(userId, { full_name: editingName.trim() }, tenantId || undefined),
    onSuccess: () => {
      setEditingUserId(null);
      refresh();
    },
  });

  const resetPw = useMutation({
    mutationFn: (userId: string) =>
      resetPassword(userId, resetPwValue, tenantId || undefined),
    onSuccess: () => { setResetPwUserId(null); setResetPwValue(""); },
  });

  const addUser = useMutation({
    mutationFn: () =>
      createUser(
        { email: newUserEmail.trim(), full_name: newUserName.trim(), password: newUserPassword, is_tenant_admin: newUserIsTenantAdmin },
        tenantId || undefined,
      ),
    onSuccess: () => {
      setShowCreateUser(false);
      setNewUserEmail("");
      setNewUserName("");
      setNewUserPassword("");
      setNewUserIsTenantAdmin(false);
      refresh();
    },
  });

  if (!tenantId) {
    return <div className="notice">Vui lòng chọn tenant để xem người dùng và phân quyền.</div>;
  }

  const isLoading = usersQuery.isLoading || rolesQuery.isLoading || permissionsQuery.isLoading;
  const hasError = usersQuery.isError || rolesQuery.isError || permissionsQuery.isError;
  const isBusy = changeUserType.isPending || saveRole.isPending || addRole.isPending || removeSelectedRole.isPending || addUser.isPending || deactivateUser.isPending || renameUser.isPending || resetPw.isPending;

  return (
    <div className="users-page">
      <div className="users-page-header">
        <div>
          <h2>Quản Lý Quyền</h2>
          <p>Phân quyền theo loại người dùng và vai trò tùy chỉnh trong tenant hiện tại.</p>
        </div>
        <div className="users-tabs" role="tablist" aria-label="Quản lý quyền">
          <button className={tab === "users" ? "active" : ""} onClick={() => setTab("users")} type="button">
            Người dùng
          </button>
          <button className={tab === "roles" ? "active" : ""} onClick={() => setTab("roles")} type="button">
            Vai trò & quyền
          </button>
        </div>
      </div>

      {isLoading && <div className="loading">Đang tải dữ liệu...</div>}
      {hasError && <div className="error">Không tải được dữ liệu phân quyền. Vui lòng thử lại.</div>}
      {(changeUserType.isError || saveRole.isError || addRole.isError || removeSelectedRole.isError) && (
        <div className="error">Thao tác phân quyền thất bại. Kiểm tra quyền hoặc trạng thái vai trò.</div>
      )}
      {(deactivateUser.isError || renameUser.isError) && (
        <div className="error">Cập nhật người dùng thất bại. Vui lòng thử lại.</div>
      )}
      {resetPw.isError && (
        <div className="error">Đặt lại mật khẩu thất bại. Vui lòng thử lại.</div>
      )}

      {!isLoading && !hasError && tab === "users" && (
        <>
          {canManageUsers && (
            showCreateUser ? (
              <form
                className="user-create-form"
                onSubmit={(e) => { e.preventDefault(); addUser.mutate(); }}
              >
                <div className="user-create-grid">
                  <input
                    type="email"
                    placeholder="Email"
                    value={newUserEmail}
                    onChange={(e) => setNewUserEmail(e.target.value)}
                    required
                    disabled={addUser.isPending}
                  />
                  <input
                    type="text"
                    placeholder="Họ tên"
                    value={newUserName}
                    onChange={(e) => setNewUserName(e.target.value)}
                    required
                    disabled={addUser.isPending}
                  />
                  <input
                    type="password"
                    placeholder="Mật khẩu (tối thiểu 12 ký tự)"
                    value={newUserPassword}
                    onChange={(e) => setNewUserPassword(e.target.value)}
                    required
                    minLength={12}
                    disabled={addUser.isPending}
                    className="user-create-password"
                  />
                  {isInternalAdmin && (
                    <label className="user-create-checkbox">
                      <input
                        type="checkbox"
                        checked={newUserIsTenantAdmin}
                        onChange={(e) => setNewUserIsTenantAdmin(e.target.checked)}
                        disabled={addUser.isPending}
                      />
                      Quản trị tenant
                    </label>
                  )}
                </div>
                <div className="user-create-actions">
                  <button
                    type="submit"
                    className="user-create-submit"
                    disabled={addUser.isPending || !newUserEmail.trim() || !newUserName.trim() || newUserPassword.length < 12}
                  >
                    {addUser.isPending ? "Đang tạo..." : "Tạo người dùng"}
                  </button>
                  <button
                    type="button"
                    className="user-create-cancel"
                    onClick={() => setShowCreateUser(false)}
                    disabled={addUser.isPending}
                  >
                    Hủy
                  </button>
                </div>
                {addUser.isError && (
                  <div className="error">Tạo người dùng thất bại. Email có thể đã tồn tại.</div>
                )}
              </form>
            ) : (
              <div className="user-list-header">
                <button type="button" className="user-add-btn" onClick={() => setShowCreateUser(true)}>
                  <Plus size={14} /> Thêm người dùng
                </button>
              </div>
            )
          )}
          <div className="data-table-wrap">
            <table className="data-table users-role-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Họ tên</th>
                  <th>Loại người dùng</th>
                  <th>Vai trò</th>
                  <th>Trạng thái</th>
                  {canManageUsers && <th>Hành động</th>}
                </tr>
              </thead>
              <tbody>
                {users.length === 0 && (
                  <tr>
                    <td colSpan={canManageUsers ? 6 : 5} className="table-empty">
                      Chưa có người dùng nào trong tenant này.
                    </td>
                  </tr>
                )}
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>{user.email}</td>
                    <td>{user.full_name}</td>
                    <td>
                      {user.is_internal_admin ? (
                        "Quản trị hệ thống"
                      ) : (
                        <select
                          className="role-select"
                          value={userTypeKey(user)}
                          disabled={isBusy}
                          onChange={(event) => changeUserType.mutate({ user, roleKey: event.target.value })}
                        >
                          <option value="">Chưa gán</option>
                          {assignableTypeRoles.map((role) => (
                            <option key={role.id} value={role.key}>
                              {TYPE_LABELS[role.key] ?? role.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td>
                      <div className="role-badge-list">
                        {user.roles.length > 0
                          ? user.roles.map((role) => (
                              <span key={role.id} className={`role-badge${SYSTEM_TYPE_KEYS.includes(role.key) ? " role-badge--system" : ""}`}>
                                {TYPE_LABELS[role.key] ?? role.name}
                              </span>
                            ))
                          : <span className="muted-text">Chưa có vai trò</span>}
                      </div>
                    </td>
                    <td>{user.is_active ? "Đang hoạt động" : "Đã khóa"}</td>
                    {canManageUsers && (
                      <td>
                        {!user.is_internal_admin && (
                          <div className="user-actions">
                            {editingUserId === user.id ? (
                              <>
                                <input
                                  type="text"
                                  value={editingName}
                                  onChange={(e) => setEditingName(e.target.value)}
                                  disabled={renameUser.isPending}
                                  className="user-actions-input"
                                />
                                <button
                                  type="button"
                                  title="Lưu"
                                  disabled={renameUser.isPending || !editingName.trim()}
                                  onClick={() => renameUser.mutate(user.id)}
                                >
                                  <Check size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingUserId(null)}
                                  disabled={renameUser.isPending}
                                >
                                  Hủy
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                title="Sửa tên"
                                onClick={() => { setEditingUserId(user.id); setEditingName(user.full_name); }}
                                disabled={isBusy}
                              >
                                Sửa
                              </button>
                            )}
                            <button
                              type="button"
                              title={user.is_active ? "Khóa tài khoản" : "Mở khóa tài khoản"}
                              disabled={isBusy}
                              onClick={() => deactivateUser.mutate(user)}
                            >
                              {user.is_active ? "Khóa" : "Mở khóa"}
                            </button>
                            {resetPwUserId === user.id ? (
                              <>
                                <input
                                  type="password"
                                  placeholder="Mật khẩu mới (≥12)"
                                  value={resetPwValue}
                                  onChange={(e) => setResetPwValue(e.target.value)}
                                  minLength={12}
                                  disabled={resetPw.isPending}
                                  className="user-actions-input"
                                />
                                <button
                                  type="button"
                                  title="Lưu mật khẩu mới"
                                  disabled={resetPw.isPending || resetPwValue.length < 12}
                                  onClick={() => resetPw.mutate(user.id)}
                                >
                                  <Check size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => { setResetPwUserId(null); setResetPwValue(""); }}
                                  disabled={resetPw.isPending}
                                >
                                  Hủy
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                title="Đặt lại mật khẩu"
                                disabled={isBusy}
                                onClick={() => { setResetPwUserId(user.id); setResetPwValue(""); }}
                              >
                                Reset MK
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {!isLoading && !hasError && tab === "roles" && (
        <div className="roles-layout">
          <aside className="roles-list">
            {roles.map((role) => (
              <button
                key={role.id}
                className={`role-list-item${selectedRoleId === role.id ? " active" : ""}`}
                onClick={() => setSelectedRoleId(role.id)}
                type="button"
              >
                <span>{TYPE_LABELS[role.key] ?? role.name}</span>
                <small>{role.is_system ? "Hệ thống" : `${role.user_count} người dùng`}</small>
              </button>
            ))}
            {isInternalAdmin && (
              <form
                className="role-create-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (newRoleName.trim()) addRole.mutate();
                }}
              >
                <input
                  value={newRoleName}
                  onChange={(event) => setNewRoleName(event.target.value)}
                  placeholder="Tên vai trò tùy chỉnh"
                  disabled={isBusy}
                />
                <button type="submit" className="icon-btn" title="Tạo vai trò" disabled={isBusy || !newRoleName.trim()}>
                  <Plus size={15} />
                </button>
              </form>
            )}
          </aside>

          <section className="permission-matrix">
            {selectedRole ? (
              <>
                <div className="permission-matrix-header">
                  <div>
                    <input
                      className="role-name-input"
                      value={draftName}
                      onChange={(event) => setDraftName(event.target.value)}
                      disabled={!editableRole || isBusy}
                    />
                    <div className="role-meta">
                      {selectedRole.is_system ? "Vai trò hệ thống, chỉ xem quyền" : "Vai trò tùy chỉnh của tenant"}
                    </div>
                  </div>
                  <div className="role-actions">
                    {!editableRole && <span className="role-readonly"><Lock size={13} /> Chỉ xem</span>}
                    {editableRole && (
                      <>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Lưu vai trò"
                          disabled={isBusy || !draftName.trim()}
                          onClick={() => saveRole.mutate()}
                        >
                          <Save size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn--danger"
                          title="Xóa vai trò"
                          disabled={isBusy || selectedRole.user_count > 0}
                          onClick={() => removeSelectedRole.mutate()}
                        >
                          <Trash2 size={15} />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="permission-groups">
                  {Object.entries(permissionGroups).map(([group, items]) => (
                    <div key={group} className="permission-group">
                      <h3>{group}</h3>
                      <div className="permission-rows">
                        {items.map((permission) => {
                          const checked = draftPermissions.has(permission.key);
                          return (
                            <label key={permission.id} className="permission-row">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={!editableRole || isBusy}
                                onChange={(event) => {
                                  setDraftPermissions((prev) => {
                                    const next = new Set(prev);
                                    if (event.target.checked) next.add(permission.key);
                                    else next.delete(permission.key);
                                    return next;
                                  });
                                }}
                              />
                              <span>{permission.description}</span>
                              {checked && <Check size={14} />}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="table-empty">Chưa có vai trò nào để hiển thị.</div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
