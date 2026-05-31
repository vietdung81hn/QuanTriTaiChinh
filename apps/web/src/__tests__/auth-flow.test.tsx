import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AuthFlow } from "../features/auth/AuthFlow";

describe("AuthFlow", () => {
  it("renders login form", () => {
    render(<AuthFlow onAuthenticated={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Đăng nhập" })).toBeInTheDocument();
    expect(screen.getByText("Email đăng nhập")).toBeInTheDocument();
    expect(screen.getByText("Mật khẩu")).toBeInTheDocument();
  });
});
