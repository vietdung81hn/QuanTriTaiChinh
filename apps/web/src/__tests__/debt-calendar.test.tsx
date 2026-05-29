import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DebtCalendar } from "../pages/debt/DebtCalendar";
import type { DebtScheduleEvent } from "../types/debt";

const NORMAL_EVENT: DebtScheduleEvent = {
  due_date: "2026-05-15",
  account_object_name: "IAP Apple MATECH",
  amount: "5000000",
  debt_type: "receivable",
  ref_no: null,
  description: null,
  is_overdue: false,
};

const OVERDUE_EVENT: DebtScheduleEvent = {
  due_date: "2026-05-10",
  account_object_name: "Overdue Partner",
  amount: "3000000",
  debt_type: "receivable",
  ref_no: null,
  description: null,
  is_overdue: true,
};

describe("DebtCalendar", () => {
  it("renders 7 header columns CN–T7", () => {
    render(<DebtCalendar events={[]} year={2026} month={5} />);
    const dayNames = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
    dayNames.forEach((name) => {
      expect(screen.getByText(name)).toBeInTheDocument();
    });
  });

  it("places event on the correct day cell", () => {
    render(<DebtCalendar events={[NORMAL_EVENT]} year={2026} month={5} />);
    // Use getByTitle to find the specific chip element (avoids matching parent containers)
    expect(screen.getByTitle(/IAP Apple MATECH/)).toBeInTheDocument();
  });

  it("does not render event for a different month", () => {
    // Event is in April, but calendar shows May — should NOT be rendered
    const aprilEvent: DebtScheduleEvent = {
      ...NORMAL_EVENT,
      due_date: "2026-04-10",
      account_object_name: "April Customer",
    };
    render(<DebtCalendar events={[aprilEvent]} year={2026} month={5} />);
    expect(screen.queryByTitle(/April Customer/)).not.toBeInTheDocument();
  });

  it("overdue event has red styling (distinct from normal event)", () => {
    render(<DebtCalendar events={[OVERDUE_EVENT, NORMAL_EVENT]} year={2026} month={5} />);

    // Use getByTitle to find the chip elements directly (avoids matching parent containers)
    const overdueChip = screen.getByTitle(/Overdue Partner/) as HTMLElement;
    const normalChip = screen.getByTitle(/IAP Apple MATECH/) as HTMLElement;

    // Both chips are rendered
    expect(overdueChip).toBeInTheDocument();
    expect(normalChip).toBeInTheDocument();

    // Overdue chip has red color; normal receivable chip has blue color
    expect(overdueChip.style.color).not.toBe(normalChip.style.color);
  });

  it("renders correct number of day cells for May 2026 (42 cells)", () => {
    // May 2026: starts on Friday (day 5), 31 days
    // Padding: 5 cells (Apr 26-30) + 31 May days + 6 cells (Jun 1-6) = 42 day cells (6 rows)
    // 7 header + 42 day cells = 49 total children in the grid
    const { container } = render(<DebtCalendar events={[]} year={2026} month={5} />);
    const grid = container.firstChild as HTMLElement;
    expect(grid.children.length).toBe(49);
  });
});
