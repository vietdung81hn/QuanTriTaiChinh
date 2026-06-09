import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DatasourceSettings } from "../features/datasources/DatasourceSettings";

vi.mock("../lib/api", () => ({
  listDatasources: vi.fn(async () => []),
  createDatasource: vi.fn(),
  updateDatasource: vi.fn(),
  deleteDatasource: vi.fn(),
  activateDatasource: vi.fn(),
  createTenant: vi.fn(),
  testDatasource: vi.fn(),
  testDatasourceParams: vi.fn(),
}));

describe("DatasourceSettings connection type", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("toggles tunnel fields when Cloudflare Tunnel is selected", async () => {
    render(<DatasourceSettings tenantId="tenant-1" />);

    // Open the add form.
    fireEvent.click(await screen.findByText("+ Thêm kết nối"));

    // Direct connection shows Server host, not the tunnel fields.
    expect(screen.getByText("Server host *")).toBeInTheDocument();
    expect(screen.queryByText("Tunnel hostname *")).not.toBeInTheDocument();

    // Switch to Cloudflare Tunnel.
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "cloudflare_tunnel" } });

    await waitFor(() => {
      expect(screen.getByText("Tunnel hostname *")).toBeInTheDocument();
    });
    expect(screen.getByText("Access Client ID *")).toBeInTheDocument();
    expect(screen.getByText(/Access Token Secret/)).toBeInTheDocument();
    // Server host / instance fields are hidden for a tunnel connection.
    expect(screen.queryByText("Server host *")).not.toBeInTheDocument();
    expect(screen.queryByText("Instance name")).not.toBeInTheDocument();
  });
});
