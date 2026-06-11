import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";

import { ErrorLogTab } from "../features/admin/ErrorLogTab";
import { HealthTab } from "../features/admin/HealthTab";

vi.mock("../lib/api", async () => {
  const actual = await vi.importActual<typeof import("../lib/api")>("../lib/api");
  return {
    ...actual,
    getHealth: vi.fn().mockResolvedValue({
      status: "ok", uptime_seconds: 3661, version: "0.1.0",
      database_ok: true, database_latency_ms: 1.2,
      errors_1h: 2, errors_24h: 5, errors_unresolved: 3,
    }),
    checkDatasourcesHealth: vi.fn().mockResolvedValue([]),
    listErrorLogs: vi.fn().mockResolvedValue({
      items: [{
        id: "e1", created_at: new Date().toISOString(), level: "error", source: "http",
        error_type: "ValueError", message: "boom", path: "GET /x", status_code: 500,
        tenant_id: null, actor_user_id: null, traceback: "trace", context: {},
        request_id: null, resolved: false, resolved_at: null, resolved_by: null, resolution_note: null,
      }],
      total: 1,
    }),
  };
});

function wrap(node: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{node}</QueryClientProvider>);
}

describe("HealthTab", () => {
  it("shows uptime and error counts", async () => {
    wrap(<HealthTab />);
    await waitFor(() => expect(screen.getByText("1h 1m")).toBeInTheDocument());
    expect(screen.getByText("2 / 5")).toBeInTheDocument();
  });
});

describe("ErrorLogTab", () => {
  it("lists error rows with resolve action", async () => {
    wrap(<ErrorLogTab />);
    await waitFor(() => expect(screen.getByText("boom")).toBeInTheDocument());
    expect(screen.getByText("GET /x")).toBeInTheDocument();
  });
});
