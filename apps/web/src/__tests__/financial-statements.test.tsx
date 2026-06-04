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
  fetchFinancialStatementReport: vi.fn(async (code: string) => ({
    ...MOCK_REPORT,
    report_code: code,
    title: code === "F01-DNN" ? "Bang can doi tai khoan" : "Bao cao tai chinh",
  })),
}));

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
    renderWithQuery(<FinancialStatementsPage />);

    expect(screen.getByRole("tab", { name: "B01a-DNN" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "B02-DNN" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "B03-DNN" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "F01-DNN" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Loi nhuan sau thue")).toBeInTheDocument());
  });

  it("switches active report tab", async () => {
    const api = await import("../pages/financial-statements/api");
    renderWithQuery(<FinancialStatementsPage />);

    fireEvent.click(screen.getByRole("tab", { name: "F01-DNN" }));

    await waitFor(() => {
      expect(api.fetchFinancialStatementReport).toHaveBeenCalledWith(
        "F01-DNN",
        expect.any(Object),
        "tenant-1",
      );
    });
  });

  it("reloads when fiscal year filter changes", async () => {
    const api = await import("../pages/financial-statements/api");
    renderWithQuery(<FinancialStatementsPage />);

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
    renderWithQuery(<FinancialStatementsPage />);

    await waitFor(() => expect(screen.getByText("Loi nhuan sau thue")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /PDF\/In/ }));

    expect(window.print).toHaveBeenCalled();
  });

  it("exports the active report to an Excel-compatible file", async () => {
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    renderWithQuery(<FinancialStatementsPage />);

    await waitFor(() => expect(screen.getByText("Loi nhuan sau thue")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /Import Excel/ }));

    expect(URL.createObjectURL).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
  });
});
