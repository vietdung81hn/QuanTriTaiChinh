import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DebtPlanSummaryCards } from "../pages/debt/DebtPlanSummaryCards";
import type { DebtPlanSummary } from "../types/debt";

const SAMPLE: DebtPlanSummary = {
  total_receivable: "125000000",
  total_payable: "82000000",
  total_paid: "40000000",
  total_remaining: "167000000",
  total_overdue: "25000000",
};

describe("DebtPlanSummaryCards", () => {
  it("renders all 5 cards", () => {
    render(<DebtPlanSummaryCards data={SAMPLE} loading={false} />);
    expect(screen.getByText("Tổng phải thu")).toBeInTheDocument();
    expect(screen.getByText("Tổng phải trả")).toBeInTheDocument();
    expect(screen.getByText("Đã thanh toán")).toBeInTheDocument();
    expect(screen.getByText("Còn phải thu/trả")).toBeInTheDocument();
    expect(screen.getByText("Quá hạn")).toBeInTheDocument();
  });

  it("shows skeleton while loading", () => {
    render(<DebtPlanSummaryCards data={undefined} loading={true} />);
    expect(screen.getByLabelText("Đang tải dữ liệu...")).toBeInTheDocument();
  });

  it("falls back to 0 when data missing", () => {
    render(<DebtPlanSummaryCards data={undefined} loading={false} />);
    const zeros = screen.getAllByText("0 đ");
    expect(zeros.length).toBe(5);
  });
});
