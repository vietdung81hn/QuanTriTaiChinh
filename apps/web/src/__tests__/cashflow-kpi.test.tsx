import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CashflowSummaryKpi } from "../pages/cashflow/components/CashflowSummaryKpi";
import type { CashflowSummary } from "../types/cashflow";

const SAMPLE: CashflowSummary = {
  total_inflow: "85279298407",
  total_outflow: "84580227586",
  net_cashflow: "699070821",
};

describe("CashflowSummaryKpi", () => {
  it("renders 3 cards with correct labels", () => {
    render(<CashflowSummaryKpi data={SAMPLE} loading={false} />);
    expect(screen.getByText("Tổng dòng thu")).toBeInTheDocument();
    expect(screen.getByText("Tổng dòng chi")).toBeInTheDocument();
    expect(screen.getByText("Dòng tiền thuần")).toBeInTheDocument();
  });

  it("shows loading skeleton when loading", () => {
    render(<CashflowSummaryKpi data={undefined} loading={true} />);
    expect(screen.getByLabelText("Đang tải dữ liệu...")).toBeInTheDocument();
  });

  it("shows 0 đ in zero state when data is zero", () => {
    const zero: CashflowSummary = { total_inflow: "0", total_outflow: "0", net_cashflow: "0" };
    render(<CashflowSummaryKpi data={zero} loading={false} />);
    const zeros = screen.getAllByText("0 đ");
    expect(zeros.length).toBeGreaterThanOrEqual(2);
  });

  it("shows + prefix when net_cashflow is positive", () => {
    render(<CashflowSummaryKpi data={SAMPLE} loading={false} />);
    const values = screen.getAllByText(/^\+/);
    expect(values.length).toBeGreaterThan(0);
  });
});
