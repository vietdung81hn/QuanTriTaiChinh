import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";

import { AdminConsolePage } from "../features/admin/AdminConsolePage";
import type { CurrentUser } from "../lib/api";

vi.mock("../lib/api", async () => {
  const actual = await vi.importActual<typeof import("../lib/api")>("../lib/api");
  return {
    ...actual,
    adminOverview: vi.fn().mockResolvedValue({
      tenants_total: 0,
      tenants_active: 0,
      tenants_suspended: 0,
      tenants_mfa_required: 0,
      users_active: 0,
      datasources_active: 0,
      tenants_with_active_datasource: 0,
      activity_24h: [],
      recent_events: [],
    }),
  };
});

function wrap(node: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{node}</QueryClientProvider>);
}

const internalAdmin: CurrentUser = {
  id: "1", tenant_id: null, email: "a@b.c", full_name: "Admin",
  is_internal_admin: true, is_tenant_admin: false, permissions: [],
};

const tenantUser: CurrentUser = {
  ...internalAdmin, is_internal_admin: false, is_tenant_admin: true,
};

describe("AdminConsolePage", () => {
  it("blocks non internal admins", () => {
    wrap(<AdminConsolePage user={tenantUser} />);
    expect(screen.getByText(/chỉ dành cho quản trị viên hệ thống/i)).toBeInTheDocument();
  });

  it("renders the six admin tabs for internal admins", () => {
    wrap(<AdminConsolePage user={internalAdmin} />);
    expect(screen.getByText("Bảng điều khiển Quản trị")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Quản lý Tenant" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nhật ký kiểm toán" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Phiên & Bảo mật" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tình trạng Server" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log ghi nhận lỗi" })).toBeInTheDocument();
  });
});
