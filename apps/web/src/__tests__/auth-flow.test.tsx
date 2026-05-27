import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AuthFlow } from "../features/auth/AuthFlow";

describe("AuthFlow", () => {
  it("renders login form", () => {
    render(<AuthFlow onAuthenticated={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByText("Email")).toBeInTheDocument();
    expect(screen.getByText("Password")).toBeInTheDocument();
  });
});
