import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TenantContext } from "../lib/TenantContext";
import { FinancialStatementGrid } from "../pages/financial-statements/FinancialStatementGrid";
import { FinancialStatementsPage } from "../pages/financial-statements/FinancialStatementsPage";
import type { FinancialStatementReport } from "../types/financialStatements";

const MOCK_REPORT = vi.hoisted(() => ({
  report_code: "B02-DNN",
  title: "Bao cao ket qua hoat dong kinh doanh",
  subtitle: "Nam 2026",
  method_note: null,
  columns: [
    { key: "label", label: "Chi tieu", type: "text", width: 260, align: "left", group: null },
    { key: "code", label: "Ma so", type: "text", width: 80, align: "center", group: null },
    { key: "current_year", label: "Nam nay", type: "amount", width: 160, align: "right", group: null },
    { key: "previous_year", label: "Nam truoc", type: "amount", width: 160, align: "right", group: null },
  ],
  rows: [
    {
      key: "row-1",
      kind: "detail",
      level: 0,
      label: "Loi nhuan sau thue",
      code: "60",
      note: null,
      account_number: null,
      values: { current_year: -43449129757, previous_year: 0 },
      source: {},
    },
  ],
  source: { procedure: "Proc_GL_CreateFRReportDetail", generated_at: "2026-06-02T00:00:00Z", report_type: "2" },
}));

vi.mock("../pages/financial-statements/api", () => ({
  fetchFinancialStatementCatalog: vi.fn(async () => ({
    items: [
      { code: "B01a-DNN", title: "B01", available: true, source_report_type: "1", source_name: null, saved_report_count: 0 },
      { code: "B02-DNN", title: "B02", available: true, source_report_type: "2", source_name: null, saved_report_count: 0 },
      { code: "B03-DNN", title: "B03", available: true, source_report_type: "3", source_name: null, saved_report_count: 0 },
      { code: "F01-DNN", title: "F01", available: true, source_report_type: "4", source_name: null, saved_report_count: 0 },
    ],
  })),
  fetchFinancialStatementReport: vi.fn(async (code: string, filters?: { from_date?: string }) => {
    if (code === "B01a-DNN") {
      const monthlyAmounts: Record<string, number> = {
        "2026-01-01": -100,
        "2026-02-01": -200,
        "2026-03-01": -200,
      };
      const endingAmount = filters?.from_date ? (monthlyAmounts[filters.from_date] ?? -43449129757) : -43449129757;
      return {
        ...MOCK_REPORT,
        report_code: code,
        title: "Bao cao tinh hinh tai chinh",
        columns: [
          { key: "label", label: "Chi tieu", type: "text", width: 260, align: "left", group: null },
          { key: "code", label: "Ma so", type: "text", width: 80, align: "center", group: null },
          { key: "ending_amount", label: "So cuoi nam", type: "amount", width: 160, align: "right", group: null },
          { key: "beginning_amount", label: "So dau nam", type: "amount", width: 160, align: "right", group: null },
        ],
        rows: MOCK_REPORT.rows.map((row) => ({
          ...row,
          values: { ending_amount: endingAmount, beginning_amount: 0 },
        })),
      };
    }

    if (code === "B02-DNN" || code === "B03-DNN") {
      const monthlyAmounts: Record<string, number> = {
        "2026-01-01": code === "B02-DNN" ? 110 : 310,
        "2026-02-01": code === "B02-DNN" ? 120 : 320,
        "2026-03-01": code === "B02-DNN" ? 130 : 330,
      };
      const currentYear = filters?.from_date ? (monthlyAmounts[filters.from_date] ?? -43449129757) : -43449129757;
      return {
        ...MOCK_REPORT,
        report_code: code,
        title: code === "B02-DNN" ? "Bao cao ket qua hoat dong kinh doanh" : "Bao cao luu chuyen tien te",
        method_note: code === "B03-DNN" ? "Theo phuong phap truc tiep" : null,
        rows: MOCK_REPORT.rows.map((row) => ({
          ...row,
          values: { current_year: currentYear, previous_year: 0 },
        })),
      };
    }

    return {
      ...MOCK_REPORT,
      report_code: code,
      title: code === "F01-DNN" ? "Bang can doi tai khoan" : "Bao cao tai chinh",
    };
  }),
  fetchHiddenRows: vi.fn(async () => ({ row_keys: [] })),
  saveHiddenRows: vi.fn(async (_code: string, rowKeys: string[]) => ({ row_keys: rowKeys })),
  fetchRatioCatalog: vi.fn(async () => ({
    items: [
      { id: "current_ratio", group: "I. Thanh khoản", label: "Tỷ số thanh toán hiện hành", unit: "Lần", benchmark: "> 1", manual: false },
      { id: "price", group: "V. Giá thị trường", label: "Giá thị trường, P", unit: "Đồng", benchmark: "", manual: true },
    ],
  })),
  // Backend serializes Decimal as a JSON string; mirror that so formatting is exercised.
  fetchRatioPeriod: vi.fn(async (_year: number, periodKey: string) => ({
    period_key: periodKey,
    values: { current_ratio: "1.41", price: null },
    manual: {},
  })),
  saveRatioInputs: vi.fn(async (year: number, periodKey: string, values: Record<string, number>) => ({
    year,
    period_key: periodKey,
    values,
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

const REPORT: FinancialStatementReport = {
  report_code: "B02-DNN",
  title: "Bao cao ket qua hoat dong kinh doanh",
  subtitle: "Nam 2026",
  method_note: null,
  columns: [
    { key: "label", label: "Chi tieu", type: "text", width: 260, align: "left", group: null },
    { key: "code", label: "Ma so", type: "text", width: 80, align: "center", group: null },
    { key: "current_year", label: "Nam nay", type: "amount", width: 160, align: "right", group: null },
    { key: "previous_year", label: "Nam truoc", type: "amount", width: 160, align: "right", group: null },
  ],
  rows: [
    {
      key: "row-1",
      kind: "detail",
      level: 0,
      label: "Loi nhuan sau thue",
      code: "60",
      note: null,
      account_number: null,
      values: { current_year: -43449129757, previous_year: 0 },
      source: {},
    },
  ],
  source: { procedure: "Proc_GL_CreateFRReportDetail", generated_at: "2026-06-02T00:00:00Z", report_type: "2" },
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  Object.defineProperty(window, "print", { writable: true, value: vi.fn() });
  Object.defineProperty(URL, "createObjectURL", { writable: true, value: vi.fn(() => "blob:financial-report") });
  Object.defineProperty(URL, "revokeObjectURL", { writable: true, value: vi.fn() });
});

function renderWithQuery(ui: ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <TenantContext.Provider value="tenant-1">{ui}</TenantContext.Provider>
    </QueryClientProvider>,
  );
}

describe("FinancialStatementGrid", () => {
  it("renders report columns and negative amount formatting", () => {
    render(<FinancialStatementGrid report={REPORT} loading={false} error={null} onRetry={() => {}} />);

    expect(screen.getByText("Chỉ tiêu")).toBeInTheDocument();
    expect(screen.getByText("Năm nay")).toBeInTheDocument();
    expect(screen.getByText("Loi nhuan sau thue")).toBeInTheDocument();
    expect(screen.getByText("(43.449.129.757)")).toHaveClass("fs-negative");
  });

  it("preserves headers in empty state", () => {
    render(<FinancialStatementGrid report={{ ...REPORT, rows: [] }} loading={false} error={null} onRetry={() => {}} />);

    expect(screen.getByText("Chỉ tiêu")).toBeInTheDocument();
    expect(screen.getByText("Không có dữ liệu báo cáo cho kỳ đã chọn.")).toBeInTheDocument();
  });

  it("renders loading and error states", () => {
    const { rerender } = render(<FinancialStatementGrid report={null} loading error={null} onRetry={() => {}} />);
    expect(screen.getByText("Data Loading")).toBeInTheDocument();

    rerender(<FinancialStatementGrid report={null} loading={false} error="Datasource timeout" onRetry={() => {}} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Datasource timeout");
  });

});

describe("FinancialStatementsPage", () => {
  it("renders four tabs and loads default report", async () => {
    renderWithQuery(<FinancialStatementsPage currentUser={MOCK_USER} />);

    expect(screen.getByRole("tab", { name: "B01a-DNN" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "B02-DNN" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "B03-DNN" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "F01-DNN" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Loi nhuan sau thue")).toBeInTheDocument());
  });

  it("switches active report tab", async () => {
    const api = await import("../pages/financial-statements/api");
    renderWithQuery(<FinancialStatementsPage currentUser={MOCK_USER} />);

    fireEvent.click(screen.getByRole("tab", { name: "F01-DNN" }));

    await waitFor(() => {
      expect(api.fetchFinancialStatementReport).toHaveBeenCalledWith(
        "F01-DNN",
        expect.any(Object),
        "tenant-1",
      );
    });
  });

  it("renders month-by-month B01a statements from the selected date range", async () => {
    const api = await import("../pages/financial-statements/api");
    renderWithQuery(<FinancialStatementsPage currentUser={MOCK_USER} />);

    fireEvent.change(screen.getByLabelText("Từ ngày"), { target: { value: "2026-01-01" } });
    fireEvent.change(screen.getByLabelText("Đến ngày"), { target: { value: "2026-03-31" } });
    fireEvent.click(screen.getByRole("tab", { name: "B01a theo tháng" }));

    await waitFor(() => {
      expect(document.querySelector(".fs-monthly-summary")).toHaveTextContent("Tháng 1/2026 - Tháng 3/2026");
      expect(screen.getByText("T1/2026")).toBeInTheDocument();
      expect(screen.getByText("T2/2026")).toBeInTheDocument();
      expect(screen.getByText("T3/2026")).toBeInTheDocument();
      expect(screen.getByText("(100)")).toBeInTheDocument();
      expect(screen.getAllByText("(200)")).toHaveLength(1);
      expect(document.querySelector(".fs-grid")).toHaveStyle({ minWidth: "1048px" });
      expect(screen.queryByText("Số đầu năm")).not.toBeInTheDocument();
      expect(api.fetchFinancialStatementReport).toHaveBeenCalledWith(
        "B01a-DNN",
        expect.objectContaining({ from_date: "2026-01-01", to_date: "2026-01-31" }),
        "tenant-1",
      );
      expect(api.fetchFinancialStatementReport).toHaveBeenCalledWith(
        "B01a-DNN",
        expect.objectContaining({ from_date: "2026-02-01", to_date: "2026-02-28" }),
        "tenant-1",
      );
      expect(api.fetchFinancialStatementReport).toHaveBeenCalledWith(
        "B01a-DNN",
        expect.objectContaining({ from_date: "2026-03-01", to_date: "2026-03-31" }),
        "tenant-1",
      );
    });
  });

  it("renders month-by-month B02 and B03 statements from the selected date range", async () => {
    const api = await import("../pages/financial-statements/api");
    renderWithQuery(<FinancialStatementsPage currentUser={MOCK_USER} />);

    fireEvent.change(screen.getByLabelText("Từ ngày"), { target: { value: "2026-01-01" } });
    fireEvent.change(screen.getByLabelText("Đến ngày"), { target: { value: "2026-02-28" } });
    fireEvent.click(screen.getByRole("tab", { name: "B02 theo tháng" }));

    await waitFor(() => {
      expect(document.querySelector(".fs-monthly-summary")).toHaveTextContent("Tháng 1/2026 - Tháng 2/2026");
      expect(screen.getByText("T1/2026")).toBeInTheDocument();
      expect(screen.getByText("T2/2026")).toBeInTheDocument();
      expect(screen.getByText("110")).toBeInTheDocument();
      expect(screen.getByText("120")).toBeInTheDocument();
      expect(api.fetchFinancialStatementReport).toHaveBeenCalledWith(
        "B02-DNN",
        expect.objectContaining({ from_date: "2026-01-01", to_date: "2026-01-31" }),
        "tenant-1",
      );
      expect(api.fetchFinancialStatementReport).toHaveBeenCalledWith(
        "B02-DNN",
        expect.objectContaining({ from_date: "2026-02-01", to_date: "2026-02-28" }),
        "tenant-1",
      );
    });

    fireEvent.click(screen.getByRole("tab", { name: "B03 theo tháng" }));

    await waitFor(() => {
      expect(screen.getByText("310")).toBeInTheDocument();
      expect(screen.getByText("320")).toBeInTheDocument();
      expect(api.fetchFinancialStatementReport).toHaveBeenCalledWith(
        "B03-DNN",
        expect.objectContaining({ from_date: "2026-01-01", to_date: "2026-01-31" }),
        "tenant-1",
      );
      expect(api.fetchFinancialStatementReport).toHaveBeenCalledWith(
        "B03-DNN",
        expect.objectContaining({ from_date: "2026-02-01", to_date: "2026-02-28" }),
        "tenant-1",
      );
    });
  });

  it("lets an authorized user hide rows in the month-by-month B01a tab", async () => {
    const api = await import("../pages/financial-statements/api");
    const adminUser = { ...MOCK_USER, permissions: ["financial_statements.manage_hidden_rows"] };
    renderWithQuery(<FinancialStatementsPage currentUser={adminUser} />);

    const dateInputs = document.querySelectorAll<HTMLInputElement>('input[type="date"]');
    fireEvent.change(dateInputs[0], { target: { value: "2026-01-01" } });
    fireEvent.change(dateInputs[1], { target: { value: "2026-03-31" } });
    fireEvent.click(screen.getByRole("tab", { name: /B01a theo/ }));

    await waitFor(() => expect(screen.getByText("T1/2026")).toBeInTheDocument());
    fireEvent.click(document.querySelector(".fs-row-toggle") as HTMLButtonElement);

    await waitFor(() => {
      expect(api.saveHiddenRows).toHaveBeenCalledWith("B01a-DNN", ["row-1"], "tenant-1");
    });
  });

  it("persists hidden rows against the active month-by-month B02 report code", async () => {
    const api = await import("../pages/financial-statements/api");
    const adminUser = { ...MOCK_USER, permissions: ["financial_statements.manage_hidden_rows"] };
    renderWithQuery(<FinancialStatementsPage currentUser={adminUser} />);

    const dateInputs = document.querySelectorAll<HTMLInputElement>('input[type="date"]');
    fireEvent.change(dateInputs[0], { target: { value: "2026-01-01" } });
    fireEvent.change(dateInputs[1], { target: { value: "2026-02-28" } });
    fireEvent.click(screen.getByRole("tab", { name: "B02 theo tháng" }));

    await waitFor(() => expect(screen.getByText("T1/2026")).toBeInTheDocument());
    fireEvent.click(document.querySelector(".fs-row-toggle") as HTMLButtonElement);

    await waitFor(() => {
      expect(api.saveHiddenRows).toHaveBeenCalledWith("B02-DNN", ["row-1"], "tenant-1");
    });
  });

  it("reloads when fiscal year filter changes", async () => {
    const api = await import("../pages/financial-statements/api");
    renderWithQuery(<FinancialStatementsPage currentUser={MOCK_USER} />);

    fireEvent.change(screen.getByLabelText("Năm tài chính"), { target: { value: "2025" } });

    await waitFor(() => {
      expect(api.fetchFinancialStatementReport).toHaveBeenCalledWith(
        "B01a-DNN",
        expect.objectContaining({ year: 2025 }),
        "tenant-1",
      );
    });
  });

  it("prints the active report as PDF through the browser print dialog", async () => {
    renderWithQuery(<FinancialStatementsPage currentUser={MOCK_USER} />);

    await waitFor(() => expect(screen.getByText("Loi nhuan sau thue")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /PDF\/In/ }));

    expect(window.print).toHaveBeenCalled();
  });

  it("exports the active report to an Excel-compatible file", async () => {
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    renderWithQuery(<FinancialStatementsPage currentUser={MOCK_USER} />);

    await waitFor(() => expect(screen.getByText("Loi nhuan sau thue")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /Import Excel/ }));

    expect(URL.createObjectURL).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
  });

  it("hides hide/unhide controls for users without the manage permission", async () => {
    renderWithQuery(<FinancialStatementsPage currentUser={MOCK_USER} />);

    await waitFor(() => expect(screen.getByText("Loi nhuan sau thue")).toBeInTheDocument());
    expect(screen.queryByRole("button", { name: /Hiện dòng đã ẩn/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ẩn dòng" })).not.toBeInTheDocument();
  });

  it("lets a tenant admin hide a row and persists the change", async () => {
    const api = await import("../pages/financial-statements/api");
    const adminUser = { ...MOCK_USER, permissions: ["financial_statements.manage_hidden_rows"] };
    renderWithQuery(<FinancialStatementsPage currentUser={adminUser} />);

    await waitFor(() => expect(screen.getByText("Loi nhuan sau thue")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Ẩn dòng" }));

    await waitFor(() => {
      expect(api.saveHiddenRows).toHaveBeenCalledWith("B01a-DNN", ["row-1"], "tenant-1");
    });
  });

  it("renders the ratios tab with progressively loaded period values", async () => {
    renderWithQuery(<FinancialStatementsPage currentUser={MOCK_USER} />);

    fireEvent.click(screen.getByRole("tab", { name: /Chỉ tiêu/ }));

    await waitFor(() => expect(screen.getByText("Tỷ số thanh toán hiện hành")).toBeInTheDocument());
    // 13 period columns × current_ratio = 1,41 → at least one rendered value cell.
    await waitFor(() => expect(screen.getAllByText("1,41").length).toBeGreaterThan(0));
  });

  it("lets an authorized user edit a manual market-price input", async () => {
    const api = await import("../pages/financial-statements/api");
    const editorUser = { ...MOCK_USER, permissions: ["financial_statements.edit_ratio_inputs"] };
    renderWithQuery(<FinancialStatementsPage currentUser={editorUser} />);

    fireEvent.click(screen.getByRole("tab", { name: /Chỉ tiêu/ }));
    await waitFor(() => expect(screen.getByText("Giá thị trường, P")).toBeInTheDocument());

    const inputs = await screen.findAllByRole("textbox");
    fireEvent.change(inputs[0], { target: { value: "12000" } });
    fireEvent.blur(inputs[0]);

    await waitFor(() => {
      expect(api.saveRatioInputs).toHaveBeenCalledWith(
        expect.any(Number),
        expect.any(String),
        { price: 12000 },
        "tenant-1",
      );
    });
  });
});
