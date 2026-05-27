import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

import { AppShell } from "../features/shell/AppShell";

describe("AppShell", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (url.endsWith("/reports") || url.endsWith("/datasources")) {
          return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
        }
        return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
      })
    );
  });

  it("shows foundation navigation and empty states", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppShell
          user={{
            id: "u1",
            tenant_id: "t1",
            email: "user@example.com",
            full_name: "Finance User",
            is_internal_admin: false,
            is_tenant_admin: false,
            permissions: []
          }}
          onLogout={() => {}}
        />
      </MemoryRouter>
    );

    expect(screen.getByText("Report Navigation")).toBeInTheDocument();
    expect(screen.getByText("Nguồn Dữ Liệu")).toBeInTheDocument();
    expect(await screen.findByText("No authorized reports available.")).toBeInTheDocument();
    expect(await screen.findByText("Chưa có kết nối SQL Server nào được cấu hình.")).toBeInTheDocument();
  });
});
