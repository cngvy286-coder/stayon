import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeSettings } from "@/components/settings/ThemeSettings";
import { THEME_STORAGE_KEY } from "@/lib/theme/theme";

import { ThemeSync } from "./ThemeSync";
import { ThemeToggle } from "./ThemeToggle";

function mockSystemDark(dark: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: dark, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

const html = document.documentElement;

beforeEach(() => {
  localStorage.clear();
  html.removeAttribute("data-theme");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ThemeToggle", () => {
  it("offers dark mode while light, and switches, saves and shows the sun", async () => {
    mockSystemDark(false);
    render(
      <>
        <ThemeSync />
        <ThemeToggle />
      </>,
    );
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Chuyển sang giao diện tối" }));
    expect(html).toHaveAttribute("data-theme", "dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");

    await user.click(screen.getByRole("button", { name: "Chuyển sang giao diện sáng" }));
    expect(html).toHaveAttribute("data-theme", "light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("on Theo máy with a dark device, switches to Sáng", async () => {
    mockSystemDark(true);
    render(<ThemeToggle />);
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Chuyển sang giao diện sáng" }));
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("keeps Cài đặt → Giao diện in step both ways", async () => {
    mockSystemDark(false);
    render(
      <>
        <ThemeToggle />
        <ThemeSettings />
      </>,
    );
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Chuyển sang giao diện tối" }));
    expect(screen.getByRole("radio", { name: /Tối/ })).toBeChecked();

    await user.click(screen.getByRole("radio", { name: /Sáng/ }));
    expect(screen.getByRole("button", { name: "Chuyển sang giao diện tối" })).toBeInTheDocument();
  });
});
