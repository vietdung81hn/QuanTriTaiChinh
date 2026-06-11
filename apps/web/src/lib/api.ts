const API_BASE = "/api";
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

function readCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const method = (init.method ?? "GET").toUpperCase();
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (MUTATING_METHODS.has(method)) {
    const csrf = readCookie("qtct_csrf");
    if (csrf) headers.set("X-CSRF-Token", csrf);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    // Surface FastAPI validation errors (detail array) in addition to app errors
    const detail = Array.isArray(payload?.detail)
      ? payload.detail.map((d: any) => `[${(d.loc ?? []).join(".")}] ${d.msg}`).join(" | ")
      : undefined;
    throw new ApiError(
      payload?.error?.message ?? detail ?? `Request failed with ${response.status}`,
      response.status,
      payload?.error?.code
    );
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await request<T>(path, init);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401 && path !== "/auth/refresh") {
      try {
        await request<{ ok: boolean }>("/auth/refresh", { method: "POST" });
        return await request<T>(path, init);
      } catch {
        window.dispatchEvent(new Event("auth:unauthorized"));
      }
    }
    throw error;
  }
}

export type SseHandler = (event: string, data: unknown) => void;

/**
 * POST a JSON body and consume a Server-Sent Events stream. Calls `onEvent`
 * for each `event:`/`data:` frame. Used by the AI assistant streaming endpoint.
 */
export async function apiStream(
  path: string,
  body: unknown,
  onEvent: SseHandler,
  signal?: AbortSignal,
): Promise<void> {
  async function openStream(): Promise<Response> {
    const headers = new Headers({ "Content-Type": "application/json" });
    const csrf = readCookie("qtct_csrf");
    if (csrf) headers.set("X-CSRF-Token", csrf);

    return fetch(`${API_BASE}${path}`, {
      method: "POST",
      credentials: "include",
      headers,
      body: JSON.stringify(body),
      signal,
    });
  }

  let response = await openStream();
  if (response.status === 401) {
    try {
      await request<{ ok: boolean }>("/auth/refresh", { method: "POST" });
      response = await openStream();
    } catch {
      window.dispatchEvent(new Event("auth:unauthorized"));
    }
  }

  if (!response.ok || !response.body) {
    const payload = await response.json().catch(() => ({}));
    throw new ApiError(
      payload?.error?.message ?? `Request failed with ${response.status}`,
      response.status,
      payload?.error?.code,
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let sep: number;
    while ((sep = buffer.indexOf("\n\n")) >= 0) {
      const frame = buffer.slice(0, sep);
      buffer = buffer.slice(sep + 2);
      let event = "message";
      const dataLines: string[] = [];
      for (const line of frame.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
      }
      if (dataLines.length) {
        try {
          onEvent(event, JSON.parse(dataLines.join("\n")));
        } catch {
          /* ignore malformed frame */
        }
      }
    }
  }
}

export type LoginResponse = {
  mfa_required: boolean;
  challenge_id: string | null;
};

export type CurrentUser = {
  id: string;
  tenant_id: string | null;
  email: string;
  full_name: string;
  is_internal_admin: boolean;
  is_tenant_admin: boolean;
  permissions: string[];
};

export type Tenant = {
  id: string;
  name: string;
  slug: string;
  status: string;
  allow_tenant_user_management: boolean;
  mfa_required_for_admin: boolean;
};

export type Datasource = {
  id: string;
  tenant_id: string;
  name: string;
  database_name: string;
  server_host: string;
  port: number | null;
  instance_name: string | null;
  username: string;
  use_windows_auth: boolean;
  encrypt_connection: boolean;
  trust_server_certificate: boolean;
  is_active: boolean;
  has_secret: boolean;
  connection_type: "direct" | "cloudflare_tunnel";
  tunnel_hostname: string | null;
  tunnel_local_port: number | null;
  tunnel_access_client_id: string | null;
  has_tunnel_token: boolean;
};

export type Report = {
  id: string;
  tenant_id: string | null;
  key: string;
  name: string;
  scope: string;
  required_permission: string;
  version: number;
};

export function login(email: string, password: string) {
  return apiFetch<LoginResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
}

export function verifyOtp(challengeId: string, code: string) {
  return apiFetch<{ ok: boolean }>("/auth/mfa/verify", {
    method: "POST",
    body: JSON.stringify({ challenge_id: challengeId, code })
  });
}

export function me() {
  return apiFetch<CurrentUser>("/auth/me");
}

export function listTenants() {
  return apiFetch<Tenant[]>("/tenants");
}

function toSlug(name: string): string {
  return name.toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .slice(0, 50) || "tenant";
}

export function createTenant(name: string) {
  const slug = toSlug(name);
  return apiFetch<Tenant>("/tenants", {
    method: "POST",
    body: JSON.stringify({
      name,
      slug,
      admin_email: `admin@${slug}.qttc.app`,
      admin_full_name: name,
      admin_password: `AutoGen!${Date.now()}`,
      allow_tenant_user_management: false,
      mfa_required_for_admin: false,
    }),
  });
}

export function updateTenant(
  tenantId: string,
  payload: { name?: string; status?: string; allow_tenant_user_management?: boolean; mfa_required_for_admin?: boolean },
) {
  return apiFetch<Tenant>(`/tenants/${tenantId}`, { method: "PATCH", body: JSON.stringify(payload) });
}

export function selectTenantContext(tenantId: string) {
  return apiFetch<{ tenant_id: string }>("/tenants/context", {
    method: "POST",
    body: JSON.stringify({ tenant_id: tenantId })
  });
}

export type RoleInfo = { id: string; key: string; name: string };

export type UserRead = {
  id: string;
  tenant_id: string | null;
  email: string;
  full_name: string;
  is_internal_admin: boolean;
  is_tenant_admin: boolean;
  is_active: boolean;
  roles: RoleInfo[];
};

export type PermissionRead = {
  id: string;
  key: string;
  description: string;
  group: string;
};

export type RoleRead = {
  id: string;
  tenant_id: string | null;
  key: string;
  name: string;
  is_system: boolean;
  permissions: PermissionRead[];
  user_count: number;
};

export type RoleCreateInput = {
  name: string;
  permission_keys: string[];
};

export type RoleUpdateInput = {
  name?: string;
  permission_keys?: string[];
};

export function listUsers(tenantId?: string) {
  const qs = tenantId ? `?tenant_id=${tenantId}` : "";
  return apiFetch<UserRead[]>(`/users${qs}`);
}

export function createUser(
  payload: { email: string; full_name: string; password: string; is_tenant_admin?: boolean },
  tenantId?: string,
) {
  const qs = tenantId ? `?tenant_id=${tenantId}` : "";
  return apiFetch<UserRead>(`/users${qs}`, { method: "POST", body: JSON.stringify(payload) });
}

export function updateUser(
  userId: string,
  payload: { full_name?: string; is_active?: boolean; is_tenant_admin?: boolean },
  tenantId?: string,
) {
  const qs = tenantId ? `?tenant_id=${tenantId}` : "";
  return apiFetch<UserRead>(`/users/${userId}${qs}`, { method: "PATCH", body: JSON.stringify(payload) });
}

export function changePassword(payload: { current_password: string; new_password: string }) {
  return apiFetch<void>("/auth/change-password", { method: "POST", body: JSON.stringify(payload) });
}

export function resetPassword(userId: string, new_password: string, tenantId?: string) {
  const qs = tenantId ? `?tenant_id=${tenantId}` : "";
  return apiFetch<void>(`/users/${userId}/reset-password${qs}`, {
    method: "POST",
    body: JSON.stringify({ new_password }),
  });
}

export function listRoles(tenantId?: string, includePermissions = false) {
  const params = new URLSearchParams();
  if (tenantId) params.set("tenant_id", tenantId);
  if (includePermissions) params.set("include_permissions", "true");
  const qs = params.toString() ? `?${params.toString()}` : "";
  return apiFetch<RoleRead[]>(`/roles${qs}`);
}

export function listPermissions(tenantId?: string) {
  const qs = tenantId ? `?tenant_id=${tenantId}` : "";
  return apiFetch<PermissionRead[]>(`/permissions${qs}`);
}

export function createRole(payload: RoleCreateInput, tenantId?: string) {
  const qs = tenantId ? `?tenant_id=${tenantId}` : "";
  return apiFetch<RoleRead>(`/roles${qs}`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateRole(roleId: string, payload: RoleUpdateInput, tenantId?: string) {
  const qs = tenantId ? `?tenant_id=${tenantId}` : "";
  return apiFetch<RoleRead>(`/roles/${roleId}${qs}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteRole(roleId: string, tenantId?: string) {
  const qs = tenantId ? `?tenant_id=${tenantId}` : "";
  return apiFetch<void>(`/roles/${roleId}${qs}`, { method: "DELETE" });
}

export function assignRole(userId: string, roleId: string, tenantId?: string) {
  const qs = tenantId ? `?tenant_id=${tenantId}` : "";
  return apiFetch<void>(`/users/${userId}/roles${qs}`, {
    method: "POST",
    body: JSON.stringify({ role_id: roleId }),
  });
}

export function removeRole(userId: string, roleId: string, tenantId?: string) {
  const qs = tenantId ? `?tenant_id=${tenantId}` : "";
  return apiFetch<void>(`/users/${userId}/roles/${roleId}${qs}`, { method: "DELETE" });
}

export function logout() {
  return apiFetch<void>("/auth/logout", { method: "POST" });
}

export type DatasourceCreate = {
  name: string;
  server_host: string;
  port?: number | null;
  instance_name?: string | null;
  database_name: string;
  username: string;
  password: string;
  use_windows_auth: boolean;
  encrypt_connection: boolean;
  trust_server_certificate: boolean;
  connection_type?: "direct" | "cloudflare_tunnel";
  tunnel_hostname?: string | null;
  tunnel_access_client_id?: string | null;
  tunnel_access_token_secret?: string | null;
};

export function listDatasources(tenantId?: string) {
  const qs = tenantId ? `?tenant_id=${tenantId}` : "";
  return apiFetch<Datasource[]>(`/datasources${qs}`);
}

export function createDatasource(payload: DatasourceCreate, tenantId?: string) {
  const qs = tenantId ? `?tenant_id=${tenantId}` : "";
  return apiFetch<Datasource>(`/datasources${qs}`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export type DatasourceUpdate = Partial<DatasourceCreate> & { is_active?: boolean };

export function updateDatasource(id: string, payload: DatasourceUpdate, tenantId?: string) {
  const qs = tenantId ? `?tenant_id=${tenantId}` : "";
  return apiFetch<Datasource>(`/datasources/${id}${qs}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteDatasource(id: string, tenantId?: string) {
  const qs = tenantId ? `?tenant_id=${tenantId}` : "";
  return apiFetch<void>(`/datasources/${id}${qs}`, { method: "DELETE" });
}

export function activateDatasource(id: string, tenantId?: string) {
  const qs = tenantId ? `?tenant_id=${tenantId}` : "";
  return apiFetch<Datasource>(`/datasources/${id}/activate${qs}`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function testDatasource(datasourceId: string, tenantId?: string) {
  const qs = tenantId ? `?tenant_id=${tenantId}` : "";
  return apiFetch<{ ok: boolean; message: string }>(`/datasources/${datasourceId}/test${qs}`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function testDatasourceParams(params: DatasourceCreate, tenantId?: string) {
  const qs = tenantId ? `?tenant_id=${tenantId}` : "";
  return apiFetch<{ ok: boolean; message: string }>(`/datasources/test-connection${qs}`, {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export function listReports() {
  return apiFetch<Report[]>("/reports");
}

// ── Admin console (internal admin only) ──────────────────────────────────────

export type AuditLog = {
  id: string;
  created_at: string;
  event_type: string;
  tenant_id: string | null;
  tenant_name: string | null;
  actor_user_id: string | null;
  actor_email: string | null;
  target_type: string | null;
  target_id: string | null;
  metadata: Record<string, unknown>;
};

export type AuditLogPage = { items: AuditLog[]; total: number };

export type AdminSession = {
  family_id: string;
  user_id: string;
  user_email: string | null;
  tenant_id: string | null;
  tenant_name: string | null;
  created_at: string;
  expires_at: string;
};

export type AdminActivity = { event_type: string; count: number };

export type AdminOverview = {
  tenants_total: number;
  tenants_active: number;
  tenants_suspended: number;
  tenants_mfa_required: number;
  users_active: number;
  datasources_active: number;
  tenants_with_active_datasource: number;
  activity_24h: AdminActivity[];
  recent_events: AuditLog[];
};

export type AuditFilter = {
  event_type?: string[];
  tenant_id?: string;
  actor_user_id?: string;
  date_from?: string;
  date_to?: string;
  limit?: number;
  offset?: number;
};

export function adminOverview() {
  return apiFetch<AdminOverview>("/admin/overview");
}

export function listAuditLogs(filter: AuditFilter = {}) {
  const params = new URLSearchParams();
  (filter.event_type ?? []).forEach((e) => params.append("event_type", e));
  if (filter.tenant_id) params.set("tenant_id", filter.tenant_id);
  if (filter.actor_user_id) params.set("actor_user_id", filter.actor_user_id);
  if (filter.date_from) params.set("date_from", filter.date_from);
  if (filter.date_to) params.set("date_to", filter.date_to);
  if (filter.limit != null) params.set("limit", String(filter.limit));
  if (filter.offset != null) params.set("offset", String(filter.offset));
  const qs = params.toString() ? `?${params.toString()}` : "";
  return apiFetch<AuditLogPage>(`/admin/audit-logs${qs}`);
}

export function listSessions() {
  return apiFetch<AdminSession[]>("/admin/sessions");
}

export function revokeSession(familyId: string) {
  return apiFetch<{ revoked: number }>(`/admin/sessions/${familyId}/revoke`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export type ErrorLog = {
  id: string;
  created_at: string;
  level: string;
  source: string;
  error_type: string | null;
  message: string;
  path: string | null;
  status_code: number | null;
  tenant_id: string | null;
  actor_user_id: string | null;
  traceback: string | null;
  context: Record<string, unknown>;
  request_id: string | null;
  resolved: boolean;
  resolved_at: string | null;
  resolved_by: string | null;
  resolution_note: string | null;
};

export type ErrorLogPage = { items: ErrorLog[]; total: number };

export type ErrorLogFilter = {
  level?: string;
  source?: string;
  resolved?: boolean;
  date_from?: string;
  date_to?: string;
  limit?: number;
  offset?: number;
};

export type HealthReport = {
  status: string;
  uptime_seconds: number;
  version: string;
  database_ok: boolean;
  database_latency_ms: number | null;
  errors_1h: number;
  errors_24h: number;
  errors_unresolved: number;
};

export type DatasourceHealth = {
  datasource_id: string;
  datasource_name: string;
  tenant_id: string | null;
  tenant_name: string | null;
  connection_type: string;
  ok: boolean;
  message: string;
  latency_ms: number | null;
};

export function listErrorLogs(filter: ErrorLogFilter = {}) {
  const params = new URLSearchParams();
  if (filter.level) params.set("level", filter.level);
  if (filter.source) params.set("source", filter.source);
  if (filter.resolved != null) params.set("resolved", String(filter.resolved));
  if (filter.date_from) params.set("date_from", filter.date_from);
  if (filter.date_to) params.set("date_to", filter.date_to);
  if (filter.limit != null) params.set("limit", String(filter.limit));
  if (filter.offset != null) params.set("offset", String(filter.offset));
  const qs = params.toString() ? `?${params.toString()}` : "";
  return apiFetch<ErrorLogPage>(`/admin/error-logs${qs}`);
}

export function resolveErrorLog(id: string, payload: { resolved: boolean; resolution_note?: string }) {
  return apiFetch<ErrorLog>(`/admin/error-logs/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
}

export function getHealth() {
  return apiFetch<HealthReport>("/admin/health");
}

export function checkDatasourcesHealth() {
  return apiFetch<DatasourceHealth[]>("/admin/health/datasources");
}
