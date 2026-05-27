import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CashflowStructureChart } from "../pages/cashflow/components/CashflowStructureChart";
import type { CashflowStructureSlice } from "../types/cashflow";

const DATA: CashflowStructureSlice[] = [
  { category_name: "Thu IAP", amount: "700000", ratio: 0.7 },
  { category_name: "Thu phí", amount: "300000", ratio: 0.3 },
];

describe("CashflowStructureChart", () => {
  it("renders chart container when data is provided", () => {
    const { container } = render(<CashflowStructureChart title="Test pie" data={DATA} variant="inflow" />);
    expect(container.querySelector(".chart-container")).toBeInTheDocument();
  });

  it("shows empty state when data is empty", () => {
    render(<CashflowStructureChart title="Test pie" data={[]} variant="inflow" />);
    expect(screen.getByText("Không có dữ liệu")).toBeInTheDocument();
  });

  it("renders title prop in heading", () => {
    render(<CashflowStructureChart title="Cơ cấu dòng thu" data={DATA} variant="inflow" />);
    expect(screen.getByText("Cơ cấu dòng thu")).toBeInTheDocument();
  });
});
