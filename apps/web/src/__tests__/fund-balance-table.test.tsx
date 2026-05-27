import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FundBalanceTable } from "../pages/cashflow/components/FundBalanceTable";
import type { FundBalance } from "../types/cashflow";

const FUNDS: FundBalance[] = [
  { fund_name: "TIẾT KIỆM", bank_account_id: "ba-1", balance: "2000000000", ratio: 0.614, fund_type: "savings" },
  { fund_name: "Tiền mặt", bank_account_id: null, balance: "958553509", ratio: 0.294, fund_type: "cash" },
  { fund_name: "ACB VND", bank_account_id: "ba-2", balance: "298473135", ratio: 0.092, fund_type: "bank" },
];

describe("FundBalanceTable", () => {
  it("renders correct column headers", () => {
    render(<FundBalanceTable funds={FUNDS} loading={false} />);
    expect(screen.getByText("#")).toBeInTheDocument();
    expect(screen.getByText("Tên quỹ")).toBeInTheDocument();
    expect(screen.getByText("Số dư cuối kỳ (hiện tại)")).toBeInTheDocument();
  });

  it("first row is highest-balance fund", () => {
    render(<FundBalanceTable funds={FUNDS} loading={false} />);
    const rows = screen.getAllByRole("row");
    expect(rows[1].textContent).toContain("TIẾT KIỆM");
  });

  it("renders progress bar element per row", () => {
    const { container } = render(<FundBalanceTable funds={FUNDS} loading={false} />);
    const bars = container.querySelectorAll(".fund-progress");
    expect(bars.length).toBe(FUNDS.length);
  });
});
