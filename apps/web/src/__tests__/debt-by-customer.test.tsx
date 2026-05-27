import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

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

const EMPTY_SUPPL = {};
const NO_SAVE = vi.fn();

const TARGET_PERIOD = "2026-06";

describe("DebtByCustomerTable", () => {
  it("renders correct column count (12 columns)", () => {
    render(<DebtByCustomerTable data={[ROW]} loading={false} year={2026} targetPeriod={TARGET_PERIOD} supplMap={EMPTY_SUPPL} onSave={NO_SAVE} />);
    const headers = screen.getAllByRole("columnheader");
    expect(headers).toHaveLength(12);
    expect(screen.getByText("Dư nợ cuối kỳ")).toBeInTheDocument();
    expect(screen.getByText("Tháng TT")).toBeInTheDocument();
    expect(screen.getByText("Nguyên tệ")).toBeInTheDocument();
    expect(screen.getByText("Số tiền NT")).toBeInTheDocument();
    expect(screen.getByText("Số tiền TT")).toBeInTheDocument();
  });

  it("shows — for Nguyên tệ / Số tiền NT / Số tiền TT when supplMap is empty", () => {
    render(<DebtByCustomerTable data={[ROW]} loading={false} year={2026} targetPeriod={TARGET_PERIOD} supplMap={EMPTY_SUPPL} onSave={NO_SAVE} />);
    const dashes = screen.getAllByText("—");
    expect(dashes.length).toBeGreaterThanOrEqual(1);
  });

  it("closing_balance is formatted as VND", () => {
    render(<DebtByCustomerTable data={[ROW]} loading={false} year={2026} targetPeriod={TARGET_PERIOD} supplMap={EMPTY_SUPPL} onSave={NO_SAVE} />);
    expect(screen.getByText(/29\.848\.584\.575/)).toBeInTheDocument();
  });

  it("shows empty state when data is empty", () => {
    render(<DebtByCustomerTable data={[]} loading={false} year={2026} targetPeriod={TARGET_PERIOD} supplMap={EMPTY_SUPPL} onSave={NO_SAVE} />);
    expect(screen.getByText("Không có dữ liệu phải thu")).toBeInTheDocument();
  });

  it("collected shows - when collected is 0", () => {
    render(<DebtByCustomerTable data={[ROW]} loading={false} year={2026} targetPeriod={TARGET_PERIOD} supplMap={EMPTY_SUPPL} onSave={NO_SAVE} />);
    expect(screen.getAllByText("-").length).toBeGreaterThanOrEqual(1);
  });

  it("Tháng TT shows formatted targetPeriod", () => {
    render(<DebtByCustomerTable data={[ROW]} loading={false} year={2026} targetPeriod="2026-06" supplMap={EMPTY_SUPPL} onSave={NO_SAVE} />);
    expect(screen.getByText("06/2026")).toBeInTheDocument();
  });

  it("renders supplemental Số tiền TT, Nguyên tệ, Số tiền NT from supplMap", () => {
    const supplMap = { C001: { thang_tt: "06/2026", nguyen_te: "USD", so_tien_nt: "1000", so_tien_tt: "25000000" } };
    render(<DebtByCustomerTable data={[ROW]} loading={false} year={2026} targetPeriod={TARGET_PERIOD} supplMap={supplMap} onSave={NO_SAVE} />);
    expect(screen.getByText(/25\.000\.000/)).toBeInTheDocument();
    expect(screen.getByText("USD")).toBeInTheDocument();
    expect(screen.getByText(/1[.,]000/)).toBeInTheDocument();
  });
});
