import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DebtSummaryCards } from "../pages/debt/DebtSummaryCards";
import type { DebtSummary } from "../types/debt";

const SAMPLE: DebtSummary = {
  total_receivable: "77669145565",
  total_payable: "5000000000",
  net_debt: "72669145565",
};

const ZERO: DebtSummary = {
  total_receivable: "0",
  total_payable: "0",
  net_debt: "0",
};

describe("DebtSummaryCards", () => {
  it("renders 3 cards with correct labels", () => {
    render(<DebtSummaryCards data={SAMPLE} loading={false} />);
    expect(screen.getByText("Tổng phải thu")).toBeInTheDocument();
    expect(screen.getByText("Tổng phải trả")).toBeInTheDocument();
    expect(screen.getByText("Công nợ ròng")).toBeInTheDocument();
  });

  it("shows loading skeleton when loading", () => {
    render(<DebtSummaryCards data={undefined} loading={true} />);
    expect(screen.getByLabelText("Đang tải dữ liệu...")).toBeInTheDocument();
  });

  it("shows '0 đ' in empty state when data is undefined", () => {
    render(<DebtSummaryCards data={undefined} loading={false} />);
    const zeros = screen.getAllByText("0 đ");
    expect(zeros.length).toBeGreaterThanOrEqual(2);
  });

  it("shows '0 đ' for each card when all values are zero", () => {
    render(<DebtSummaryCards data={ZERO} loading={false} />);
    const zeros = screen.getAllByText("0 đ");
    expect(zeros).toHaveLength(3);
  });
});
