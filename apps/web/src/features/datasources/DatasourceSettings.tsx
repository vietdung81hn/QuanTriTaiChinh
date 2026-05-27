import { useEffect, useState } from "react";

import {
  createDatasource,
  createTenant,
  deleteDatasource,
  Datasource,
  DatasourceCreate,
  DatasourceUpdate,
  listDatasources,
  testDatasource,
  testDatasourceParams,
  updateDatasource,
} from "../../lib/api";

type Mode = "list" | "add" | "edit";

const EMPTY_FORM: DatasourceCreate = {
  name: "",
  server_host: "",
  port: null,
  instance_name: null,
  database_name: "",
  username: "",
  password: "",
  use_windows_auth: false,
  encrypt_connection: true,
  trust_server_certificate: false,
};

function fromDatasource(ds: Datasource): DatasourceCreate {
  return {
    name: ds.name,
    server_host: ds.server_host,
    port: ds.port ?? null,
    instance_name: ds.instance_name ?? null,
    database_name: ds.database_name,
    username: ds.username,
    password: "",
    use_windows_auth: ds.use_windows_auth,
    encrypt_connection: ds.encrypt_connection,
    trust_server_certificate: ds.trust_server_certificate,
  };
}

type Props = {
  tenantId: string;
  onTenantCreated?: (tenantId: string, tenantName: string) => void;
};

export function DatasourceSettings({ tenantId, onTenantCreated }: Props) {
  const [items, setItems] = useState<Datasource[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ok" | "error">("loading");
  const [mode, setMode] = useState<Mode>("list");
  const [editTarget, setEditTarget] = useState<Datasource | null>(null);
  const [form, setForm] = useState<DatasourceCreate>(EMPTY_FORM);
  const [tenantName, setTenantName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const tid = tenantId || undefined;

  useEffect(() => {
    if (!tenantId) { setLoadState("ok"); return; }
    setLoadState("loading");
    listDatasources(tid)
      .then((data) => { setItems(data); setLoadState("ok"); })
      .catch(() => setLoadState("error"));
  }, [tenantId]);

  function field(key: keyof DatasourceCreate, value: string | number | boolean | null) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setTestResult(null);
  }

  function openAdd() {
    setForm(EMPTY_FORM);
    setTenantName("");
    setEditTarget(null);
    setTestResult(null);
    setFormError(null);
    setMode("add");
  }

  function openEdit(ds: Datasource) {
    setForm(fromDatasource(ds));
    setEditTarget(ds);
    setTestResult(null);
    setFormError(null);
    setMode("edit");
  }

  function closeForm() {
    setMode("list");
    setEditTarget(null);
    setTestResult(null);
    setFormError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      if (mode === "add") {
        if (!tenantId) {
          // Tạo tenant trước, sau đó tạo datasource
          const newTenant = await createTenant(tenantName);
          await createDatasource(form, newTenant.id);
          onTenantCreated?.(newTenant.id, newTenant.name);
          closeForm();
          return;
        }
        const created = await createDatasource(form, tid);
        setItems((prev) => [...prev, created]);
      } else if (mode === "edit" && editTarget) {
        const patch: DatasourceUpdate = {
          name: form.name,
          server_host: form.server_host,
          port: form.port,
          instance_name: form.instance_name,
          database_name: form.database_name,
          username: form.username,
          use_windows_auth: form.use_windows_auth,
          encrypt_connection: form.encrypt_connection,
          trust_server_certificate: form.trust_server_certificate,
        };
        if (form.password) patch.password = form.password;
        const updated = await updateDatasource(editTarget.id, patch, tid);
        setItems((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      }
      closeForm();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Lỗi không xác định");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTestInForm() {
    setTesting(true);
    setTestResult(null);
    try {
      let result: { ok: boolean; message: string };
      if (mode === "edit" && editTarget && !form.use_windows_auth && !form.password) {
        result = await testDatasource(editTarget.id, tid);
      } else {
        result = await testDatasourceParams(form, tid);
      }
      setTestResult({ ok: true, message: result.message });
    } catch (err: unknown) {
      setTestResult({ ok: false, message: err instanceof Error ? err.message : "Kết nối thất bại" });
    } finally {
      setTesting(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!confirmDeleteId) return;
    setDeleting(true);
    try {
      await deleteDatasource(confirmDeleteId, tid);
      setItems((prev) => prev.filter((d) => d.id !== confirmDeleteId));
      setConfirmDeleteId(null);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Không thể xóa kết nối");
    } finally {
      setDeleting(false);
    }
  }

  const isNewCustomer = !tenantId;
  const addTitle = isNewCustomer ? "Thêm Khách Hàng" : "Thêm Kết Nối";

  return (
    <section className="panel">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <h2 style={{ margin: 0 }}>
          {mode === "list" ? "Nguồn Dữ Liệu" : mode === "add" ? addTitle : "Chỉnh Sửa Kết Nối"}
        </h2>
        {mode === "list" && (
          <button className="btn-primary" style={{ height: 32, fontSize: 12.5, padding: "0 12px" }} onClick={openAdd}>
            + {isNewCustomer ? "Thêm khách hàng" : "Thêm kết nối"}
          </button>
        )}
      </div>

      {/* List */}
      {mode === "list" && (
        <>
          {loadState === "loading" && <p className="empty">Đang tải...</p>}
          {loadState === "error" && <p className="error">Không thể tải danh sách kết nối.</p>}
          {loadState === "ok" && items.length === 0 && (
            <p className="empty">
              {isNewCustomer
                ? "Chưa có khách hàng nào. Nhấn \"+ Thêm khách hàng\" để bắt đầu."
                : "Chưa có kết nối SQL Server nào được cấu hình."}
            </p>
          )}
          {loadState === "ok" && items.length > 0 && (
            <table style={{ width: "100%", fontSize: 13, borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #dde6ee" }}>
                  <th style={{ textAlign: "left", padding: "6px 0", fontWeight: 600, color: "#687684", fontSize: 11 }}>TÊN</th>
                  <th style={{ textAlign: "left", padding: "6px 0", fontWeight: 600, color: "#687684", fontSize: 11 }}>SERVER</th>
                  <th style={{ textAlign: "left", padding: "6px 0", fontWeight: 600, color: "#687684", fontSize: 11 }}>DATABASE</th>
                  <th style={{ textAlign: "left", padding: "6px 0", fontWeight: 600, color: "#687684", fontSize: 11 }}>TRẠNG THÁI</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((ds) => (
                  <tr key={ds.id} style={{ borderBottom: "1px solid #f0f4f8" }}>
                    <td style={{ padding: "8px 0" }}>{ds.name}</td>
                    <td style={{ padding: "8px 0", color: "#687684" }}>
                      {ds.server_host}{ds.instance_name ? `\\${ds.instance_name}` : ""}
                    </td>
                    <td style={{ padding: "8px 0", color: "#687684" }}>{ds.database_name}</td>
                    <td style={{ padding: "8px 0" }}>
                      <span style={{ color: ds.is_active ? "#126c57" : "#999", fontWeight: 600 }}>
                        {ds.is_active ? "Hoạt động" : "Tắt"}
                      </span>
                    </td>
                    <td style={{ padding: "8px 0", textAlign: "right", whiteSpace: "nowrap" }}>
                      {confirmDeleteId === ds.id ? (
                        <span style={{ fontSize: 12 }}>
                          Xóa kết nối này?{" "}
                          <button
                            style={{ marginLeft: 6, height: 26, fontSize: 12, padding: "0 8px", background: "#c0392b", color: "#fff", border: "none", cursor: "pointer" }}
                            onClick={handleDeleteConfirm}
                            disabled={deleting}
                          >
                            {deleting ? "..." : "Xác nhận"}
                          </button>
                          {" "}
                          <button
                            style={{ height: 26, fontSize: 12, padding: "0 8px", background: "#f0f4f8", color: "#344654", border: "1px solid #d0dae4", cursor: "pointer" }}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Hủy
                          </button>
                        </span>
                      ) : (
                        <>
                          <button
                            style={{ height: 28, fontSize: 12, padding: "0 10px", background: "#f0f4f8", color: "#344654", border: "1px solid #d0dae4", marginRight: 6, cursor: "pointer" }}
                            onClick={() => openEdit(ds)}
                          >
                            Sửa
                          </button>
                          <button
                            style={{ height: 28, fontSize: 12, padding: "0 10px", background: "#fff", color: "#c0392b", border: "1px solid #e8c4c4", cursor: "pointer" }}
                            onClick={() => setConfirmDeleteId(ds.id)}
                          >
                            Xóa
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}

      {/* Add / Edit form */}
      {(mode === "add" || mode === "edit") && (
        <form onSubmit={handleSubmit} style={{ display: "grid", gap: 10 }}>
          {mode === "add" && isNewCustomer && (
            <label>
              Tên khách hàng *
              <input
                required
                value={tenantName}
                onChange={(e) => setTenantName(e.target.value)}
                placeholder="VD: MATECH, Công ty ABC"
                autoFocus
              />
            </label>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <label>
              Tên kết nối *
              <input required value={form.name} onChange={(e) => field("name", e.target.value)} placeholder="VD: KETOAN2026" />
            </label>
            <label>
              Database *
              <input required value={form.database_name} onChange={(e) => field("database_name", e.target.value)} placeholder="VD: KETOAN2026" />
            </label>
            <label>
              Server host *
              <input required value={form.server_host} onChange={(e) => field("server_host", e.target.value)} placeholder="VD: 192.168.1.10 hoặc DESKTOP-ABC" />
            </label>
            <label>
              Instance name
              <input
                value={form.instance_name ?? ""}
                onChange={(e) => field("instance_name", e.target.value || null)}
                placeholder="VD: SQLEXPRESS (để trống nếu không dùng)"
              />
            </label>
            <label>
              Port
              <input
                type="number"
                value={form.port ?? ""}
                onChange={(e) => field("port", e.target.value ? Number(e.target.value) : null)}
                placeholder="VD: 1433 (để trống nếu mặc định)"
              />
            </label>
            {!form.use_windows_auth && (
              <>
                <label>
                  Username{mode === "add" ? " *" : ""}
                  <input
                    required={mode === "add"}
                    value={form.username}
                    onChange={(e) => field("username", e.target.value)}
                    placeholder="VD: sa hoặc ketoan_reader"
                  />
                </label>
                <label>
                  Mật khẩu{mode === "add" ? " *" : ""}
                  <input
                    required={mode === "add"}
                    type="password"
                    value={form.password}
                    onChange={(e) => field("password", e.target.value)}
                    placeholder={mode === "edit" ? "Để trống nếu không đổi mật khẩu" : ""}
                  />
                </label>
              </>
            )}
          </div>

          <div style={{ display: "flex", gap: 16, fontSize: 13, flexWrap: "wrap" }}>
            <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <input type="checkbox" checked={form.use_windows_auth} onChange={(e) => field("use_windows_auth", e.target.checked)} />
              Xác thực Windows (Trusted_Connection)
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <input type="checkbox" checked={form.encrypt_connection} onChange={(e) => field("encrypt_connection", e.target.checked)} />
              Mã hóa kết nối (Encrypt)
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <input type="checkbox" checked={form.trust_server_certificate} onChange={(e) => field("trust_server_certificate", e.target.checked)} />
              Trust Server Certificate
            </label>
          </div>

          {formError && <p className="error" style={{ margin: 0 }}>{formError}</p>}
          {testResult && (
            <p style={{ margin: 0, fontSize: 13, color: testResult.ok ? "#126c57" : "#c0392b" }}>
              {testResult.ok ? "✓ Kết nối thành công" : `✗ ${testResult.message}`}
              {mode === "edit" && !form.use_windows_auth && !form.password && (
                <span style={{ color: "#687684", marginLeft: 6 }}>(dùng mật khẩu đã lưu)</span>
              )}
            </p>
          )}

          <div style={{ display: "flex", gap: 8, marginTop: 2 }}>
            {!(mode === "add" && isNewCustomer) && (
              <button
                type="button"
                style={{ height: 34, fontSize: 13, background: "#f0f4f8", color: "#344654", border: "1px solid #d0dae4", cursor: "pointer" }}
                onClick={handleTestInForm}
                disabled={testing || submitting}
              >
                {testing ? "Đang kiểm tra..." : "Kiểm tra kết nối"}
              </button>
            )}
            <button type="submit" className="btn-primary" disabled={submitting || testing} style={{ height: 34, fontSize: 13 }}>
              {submitting
                ? "Đang lưu..."
                : mode === "edit"
                  ? "Cập nhật"
                  : isNewCustomer
                    ? "Tạo và kết nối"
                    : "Lưu kết nối"}
            </button>
            <button
              type="button"
              style={{ height: 34, fontSize: 13, background: "#fff", color: "#344654", border: "1px solid #d0dae4", cursor: "pointer" }}
              onClick={closeForm}
            >
              Hủy
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
