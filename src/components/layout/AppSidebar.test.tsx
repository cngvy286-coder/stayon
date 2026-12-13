import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AppSidebar } from "./AppSidebar";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
}));

// The real Server Action talks to Supabase; the sidebar only needs a function.
vi.mock("@/app/(auth)/actions", () => ({ signOut: vi.fn() }));

describe("AppSidebar", () => {
  it("marks the current page as active", () => {
    render(<AppSidebar />);

    expect(screen.getByRole("link", { name: "Tổng quan" })).toHaveAttribute("aria-current", "page");
  });

  it("links to the Nhắc nhở page now that it is built (Task 16.1)", () => {
    render(<AppSidebar />);

    expect(screen.getByRole("link", { name: "Nhắc nhở" })).toHaveAttribute("href", "/reminders");
    expect(screen.queryByText("Sắp có")).not.toBeInTheDocument();
  });

  it("links to features that are ready", () => {
    render(<AppSidebar />);

    expect(screen.getByRole("link", { name: "Thời khóa biểu" })).toHaveAttribute(
      "href",
      "/schedule",
    );
    expect(screen.getByRole("link", { name: "Công việc" })).toHaveAttribute("href", "/tasks");
    expect(screen.getByRole("link", { name: "Tập trung" })).toHaveAttribute("href", "/focus");
    expect(screen.getByRole("link", { name: "Thống kê" })).toHaveAttribute("href", "/stats");
  });

  it("has a sign-out button that submits a form", () => {
    render(<AppSidebar />);

    const button = screen.getByRole("button", { name: "Đăng xuất" });
    expect(button).toHaveAttribute("type", "submit");
    expect(button.closest("form")).not.toBeNull();
  });
});
