import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DebtByCustomerTable } from "../pages/debt/DebtByCustomerTable";
import type { DebtByCustomer } from "../types/debt";

const ROW: DebtByCustomer = {
  account_object_id: "C001",
  account_object_name: "IAP Apple - MATECH",
  opening_balance: "14599269880",
  opening_balance_oc: "0",
  incurred: "15249314695",
  incurred_oc: "0",
  collected: "0",
  collected_oc: "0",
  closing_balance: "29848584575",
};

describe("DebtByCustomerTable", () => {
  it("renders correct column count (9 columns)", () => {
    render(<DebtByCustomerTable data={[ROW]} loading={false} year={2026} />);
    const headers = screen.getAllByRole("columnheader");
    expect(headers).toHaveLength(9);
    expect(screen.getByText("Dư nợ cuối kỳ")).toBeInTheDocument();
    expect(screen.getByText("Khách hàng")).toBeInTheDocument();
  });

  it("closing_balance is formatted as VND", () => {
    render(<DebtByCustomerTable data={[ROW]} loading={false} year={2026} />);
    expect(screen.getByText(/29\.848\.584\.575/)).toBeInTheDocument();
  });

  it("shows empty state when data is empty", () => {
    render(<DebtByCustomerTable data={[]} loading={false} year={2026} />);
    expect(screen.getByText("Không có dữ liệu phải thu")).toBeInTheDocument();
  });

  it("collected shows - when collected is 0", () => {
    render(<DebtByCustomerTable data={[ROW]} loading={false} year={2026} />);
    expect(screen.getAllByText("-").length).toBeGreaterThanOrEqual(1);
  });
});
