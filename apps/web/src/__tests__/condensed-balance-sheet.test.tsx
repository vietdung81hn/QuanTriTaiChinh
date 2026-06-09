import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TenantContext } from "../lib/TenantContext";
import { CondensedBalanceSheetTab } from "../pages/financial-statements/CondensedBalanceSheetTab";

vi.mock("../pages/financial-statements/api", () => ({
  fetchCondensedBsCatalog: vi.fn(async () => ({
    items: [
      { id: "100", label: "A. TÀI SẢN NGẮN HẠN", code: "100", level: 0, kind: "section", section: "asset" },
      { id: "130", label: "III. Các khoản phải thu ngắn hạn", code: "130", level: 1, kind: "detail", section: "asset" },
      { id: "270", label: "Tổng cộng tài sản (270 = 100 + 200)", code: "270", level: 0, kind: "total", section: "asset" },
      { id: "31x", label: "2. Nợ định kỳ", code: null, level: 2, kind: "detail", section: "source" },
    ],
  })),
  // Backend serializes Decimal as a JSON string; the prior-year column has data, future months are empty.
  fetchCondensedBsPeriod: vi.fn(async (_year: number, periodKey: string) => ({
    period_key: periodKey,
    values:
      periodKey === "annual"
        ? {
            "100": { amount: "700", pct: "0.7" },
            "110": { amount: "70", pct: "0.07" },
            "130": { amount: "630", pct: "0.63" },
            "270": { amount: "1000", pct: "1" },
            "300": { amount: "650", pct: "0.65" },
            "400": { amount: "350", pct: "0.35" },
            "31x": { amount: "150", pct: "0.15" },
          }
        : { "100": { amount: "0", pct: null }, "130": { amount: "0", pct: null }, "270": { amount: "0", pct: null }, "31x": { amount: "0", pct: null } },
  })),
}));

const MOCK_USER = {
  id: "user-1",
  tenant_id: "tenant-1",
  email: "user@example.com",
  full_name: "Test User",
  is_internal_admin: false,
  is_tenant_admin: false,
  permissions: [] as string[],
};

beforeEach(() => {
  vi.clearAllMocks();
});

function renderWithQuery(ui: ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <TenantContext.Provider value="tenant-1">{ui}</TenantContext.Provider>
    </QueryClientProvider>,
  );
}

describe("CondensedBalanceSheetTab", () => {
  it("renders condensed lines with proportion values for the loaded period", async () => {
    renderWithQuery(<CondensedBalanceSheetTab currentUser={MOCK_USER} />);

    await waitFor(() => expect(screen.getByText("III. Các khoản phải thu ngắn hạn")).toBeInTheDocument());
    // Derived bucket line is shown without a Mã số.
    expect(screen.getByText("2. Nợ định kỳ")).toBeInTheDocument();
    // 0.63 -> 63% in the prior-year column.
    await waitFor(() => expect(screen.getAllByText("63%").length).toBeGreaterThan(0));
    // Section total renders as 100%.
    expect(screen.getAllByText("100%").length).toBeGreaterThan(0);
  });

  it("shows an em dash for months with a zero denominator", async () => {
    renderWithQuery(<CondensedBalanceSheetTab currentUser={MOCK_USER} />);

    // 12 monthly columns return pct=null -> at least 12 dashes across the rows.
    await waitFor(() => expect(screen.getAllByText("—").length).toBeGreaterThanOrEqual(12));
  });

  it("renders the structure dashboard for the latest period with data", async () => {
    renderWithQuery(<CondensedBalanceSheetTab currentUser={MOCK_USER} />);

    expect(screen.getByText("DASHBOARD CĐKT RÚT GỌN THEO CƠ CẤU")).toBeInTheDocument();
    expect(screen.getByText(/Kỳ xem cơ cấu/)).toBeInTheDocument();
    expect(await screen.findByText(/Tỷ trọng theo nhóm tài sản/)).toBeInTheDocument();
    expect(screen.getByText("Cơ cấu Nguồn vốn")).toBeInTheDocument();
    expect(screen.getByText("Xu hướng tỷ trọng theo thời gian")).toBeInTheDocument();
    expect(screen.getByText("Chi tiết tỷ trọng theo mã số")).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByText("Tổng (tr)").length).toBeGreaterThanOrEqual(1));
  });
});
