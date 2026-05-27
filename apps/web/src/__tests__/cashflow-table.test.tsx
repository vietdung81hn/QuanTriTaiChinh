import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CashflowTable } from "../pages/cashflow/components/CashflowTable";
import type { CashflowTransactionPage, CashflowFilter } from "../types/cashflow";

const EMPTY_PAGE: CashflowTransactionPage = { items: [], total: 0, page: 1, page_size: 50 };
const FILTER: CashflowFilter = { page: 1, page_size: 50 };

const FULL_PAGE: CashflowTransactionPage = {
  items: Array.from({ length: 3 }, (_, i) => ({
    ref_date: "2026-01-01T00:00:00",
    created_by: "user1",
    flow_type: "inflow",
    source: "cash",
    group_name: null,
    category_name: "Danh mục A",
    fund_name: "Tiền mặt",
    customer_name: "KH X",
    supplier_name: null,
    contract_code: null,
    invoice_no: null,
    amount: String((i + 1) * 100000),
    description: null,
    note: null,
  })),
  total: 150,
  page: 1,
  page_size: 50,
};

describe("CashflowTable", () => {
  it("renders 13 data column headers", () => {
    render(
      <CashflowTable
        data={FULL_PAGE}
        loading={false}
        error={false}
        filter={FILTER}
        onPageChange={() => {}}
        onRetry={() => {}}
      />
    );
    const headers = ["Ngày giờ", "Người tạo", "Loại", "Nhóm", "Danh mục",
      "Quỹ", "Khách hàng", "Nhà cung cấp", "Hợp đồng", "Hóa đơn", "Số tiền", "Mô tả", "Ghi chú quan trọng"];
    headers.forEach((h) => expect(screen.getByText(h)).toBeInTheDocument());
  });

  it("shows empty state when total is 0", () => {
    render(
      <CashflowTable
        data={EMPTY_PAGE}
        loading={false}
        error={false}
        filter={FILTER}
        onPageChange={() => {}}
        onRetry={() => {}}
      />
    );
    expect(screen.getByText("Chưa có giao dịch nào")).toBeInTheDocument();
  });

  it("shows pagination controls when total exceeds page_size", () => {
    render(
      <CashflowTable
        data={FULL_PAGE}
        loading={false}
        error={false}
        filter={FILTER}
        onPageChange={() => {}}
        onRetry={() => {}}
      />
    );
    expect(screen.getAllByText(/Trang/).length).toBeGreaterThan(0);
  });
});
