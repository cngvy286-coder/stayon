import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeSync } from "@/components/layout/ThemeSync";
import { THEME_STORAGE_KEY } from "@/lib/theme/theme";

import { ThemeSettings } from "./ThemeSettings";

/** A fake device setting the test can flip, like switching Windows to dark mode. */
function mockSystem(initialDark: boolean) {
  let dark = initialDark;
  const listeners = new Set<() => void>();
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      get matches() {
        return dark;
      },
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    })),
  );
  return {
    setDark(next: boolean) {
      dark = next;
      listeners.forEach((listener) => listener());
    },
  };
}

function renderSettings() {
  render(
    <>
      <ThemeSync />
      <ThemeSettings />
    </>,
  );
  return userEvent.setup();
}

const html = document.documentElement;

beforeEach(() => {
  localStorage.clear();
  html.removeAttribute("data-theme");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ThemeSettings", () => {
  it("starts on Theo máy and follows the device", () => {
    mockSystem(true);
    renderSettings();
    expect(screen.getByRole("radio", { name: /Theo máy/ })).toBeChecked();
    expect(html).toHaveAttribute("data-theme", "dark");
  });

  it("shows the saved choice", () => {
    mockSystem(false);
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    renderSettings();
    expect(screen.getByRole("radio", { name: /Tối/ })).toBeChecked();
    expect(html).toHaveAttribute("data-theme", "dark");
  });

  it("switches at once when a choice is clicked and remembers it", async () => {
    mockSystem(false);
    const user = renderSettings();
    expect(html).toHaveAttribute("data-theme", "light");

    await user.click(screen.getByRole("radio", { name: /Tối/ }));
    expect(screen.getByRole("radio", { name: /Tối/ })).toBeChecked();
    expect(html).toHaveAttribute("data-theme", "dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");

    await user.click(screen.getByRole("radio", { name: /Sáng/ }));
    expect(html).toHaveAttribute("data-theme", "light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("on Theo máy, changes when the device changes; Sáng ignores the device", async () => {
    const system = mockSystem(false);
    const user = renderSettings();

    act(() => system.setDark(true));
    expect(html).toHaveAttribute("data-theme", "dark");

    await user.click(screen.getByRole("radio", { name: /Sáng/ }));
    act(() => system.setDark(true));
    expect(html).toHaveAttribute("data-theme", "light");
  });
});
