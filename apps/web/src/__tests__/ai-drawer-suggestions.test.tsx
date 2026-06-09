import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AIDrawer } from "../features/ai-assistant/AIDrawer";

vi.mock("../features/ai-assistant/api", () => ({
  fetchConversations: vi.fn(async () => []),
  fetchConversation: vi.fn(async () => ({ conversation: {}, messages: [] })),
  fetchSuggestedPrompts: vi.fn(async () => ({ questions: ["Câu hỏi A", "Câu hỏi B"] })),
  askAi: vi.fn(async () => {}),
}));

beforeEach(() => {
  vi.clearAllMocks();
  // jsdom does not implement Element.scrollTo (used by the auto-scroll effect).
  window.HTMLElement.prototype.scrollTo = vi.fn();
});

describe("AIDrawer suggested prompts", () => {
  it("shows per-tab suggestion chips and sends one on click", async () => {
    const api = await import("../features/ai-assistant/api");
    render(
      <AIDrawer
        open
        onClose={() => {}}
        tenantId="tenant-1"
        pageContext={{ report: "financial_statements", report_code: "B02-DNN" }}
      />,
    );

    await waitFor(() =>
      expect(api.fetchSuggestedPrompts).toHaveBeenCalledWith("B02-DNN", "tenant-1"),
    );
    const chip = await screen.findByText("Câu hỏi A");
    fireEvent.click(chip);

    await waitFor(() =>
      expect(api.askAi).toHaveBeenCalledWith(
        expect.objectContaining({ message: "Câu hỏi A" }),
        expect.any(Function),
        "tenant-1",
      ),
    );
  });

  it("shows no chips when the page has no report_code", async () => {
    const api = await import("../features/ai-assistant/api");
    render(<AIDrawer open onClose={() => {}} tenantId="tenant-1" pageContext={{ report: "cashflow" }} />);

    expect(api.fetchSuggestedPrompts).not.toHaveBeenCalled();
    expect(screen.queryByText("Câu hỏi A")).not.toBeInTheDocument();
  });
});
