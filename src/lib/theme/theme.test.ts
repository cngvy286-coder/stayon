import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  THEME_CHANGE_EVENT,
  THEME_COLORS,
  THEME_SCRIPT,
  THEME_STORAGE_KEY,
  applySavedTheme,
  getShownTheme,
  parseThemePreference,
  readThemePreference,
  resolveTheme,
  saveThemePreference,
  toggleTheme,
} from "./theme";

/** Pretend the device is in dark (true) or light (false) mode. */
function mockSystemDark(dark: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: dark && query === "(prefers-color-scheme: dark)",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

const html = document.documentElement;

beforeEach(() => {
  localStorage.clear();
  html.removeAttribute("data-theme");
  document.head.innerHTML = '<meta name="theme-color" content="#f8f8fc">';
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("parseThemePreference", () => {
  it("keeps known values and falls back to Theo máy", () => {
    expect(parseThemePreference("dark")).toBe("dark");
    expect(parseThemePreference("light")).toBe("light");
    expect(parseThemePreference("system")).toBe("system");
    expect(parseThemePreference("blue")).toBe("system");
    expect(parseThemePreference(null)).toBe("system");
  });
});

describe("resolveTheme", () => {
  it("follows the device only for Theo máy", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });
});

describe("reading and saving", () => {
  it("saves light / dark and forgets the default", () => {
    saveThemePreference("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(readThemePreference()).toBe("dark");

    saveThemePreference("system");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(readThemePreference()).toBe("system");
  });

  it("tells this tab about the change", () => {
    const listener = vi.fn();
    window.addEventListener(THEME_CHANGE_EVENT, listener);
    saveThemePreference("light");
    window.removeEventListener(THEME_CHANGE_EVENT, listener);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("treats blocked storage as Theo máy and still announces the change", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const listener = vi.fn();
    window.addEventListener(THEME_CHANGE_EVENT, listener);

    expect(readThemePreference()).toBe("system");
    expect(() => saveThemePreference("dark")).not.toThrow();
    window.removeEventListener(THEME_CHANGE_EVENT, listener);
    expect(listener).toHaveBeenCalled();
  });
});

describe("applySavedTheme", () => {
  it("sets data-theme and the browser bar colour", () => {
    mockSystemDark(true);
    applySavedTheme();
    expect(html).toHaveAttribute("data-theme", "dark");
    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute(
      "content",
      THEME_COLORS.dark,
    );

    localStorage.setItem(THEME_STORAGE_KEY, "light");
    applySavedTheme();
    expect(html).toHaveAttribute("data-theme", "light");
  });
});

describe("THEME_SCRIPT (runs in <head> before paint)", () => {
  const run = () => new Function(THEME_SCRIPT)();

  it.each([
    [null, false, "light"],
    [null, true, "dark"],
    ["dark", false, "dark"],
    ["light", true, "light"],
    ["junk", true, "dark"],
  ])("stored %s, device dark %s -> %s", (stored, systemDark, expected) => {
    if (stored) localStorage.setItem(THEME_STORAGE_KEY, stored);
    mockSystemDark(systemDark);
    run();
    expect(html).toHaveAttribute("data-theme", expected);
  });

  it("falls back to light without matchMedia or storage", () => {
    vi.stubGlobal("matchMedia", undefined);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(run).not.toThrow();
    expect(html).toHaveAttribute("data-theme", "light");
  });
});

describe("getShownTheme / toggleTheme (Task 11.2)", () => {
  it("switches what is shown and saves it", () => {
    mockSystemDark(false);
    expect(getShownTheme()).toBe("light");
    toggleTheme();
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(getShownTheme()).toBe("dark");
    toggleTheme();
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("leaves Theo máy for the opposite of the device", () => {
    mockSystemDark(true);
    expect(getShownTheme()).toBe("dark");
    toggleTheme();
    expect(readThemePreference()).toBe("light");
  });
});
