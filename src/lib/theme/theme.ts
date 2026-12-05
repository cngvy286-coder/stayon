/** What the user picks in Cài đặt → Giao diện (Task 11.1). Stored per browser, not per account. */
export const THEME_PREFERENCES = ["light", "dark", "system"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
/** The colours actually shown. */
export type Theme = "light" | "dark";

export const DEFAULT_THEME_PREFERENCE: ThemePreference = "system";
export const THEME_STORAGE_KEY = "stayon-theme";
/** Fired on window when this tab changes the preference ("storage" only fires in other tabs). */
export const THEME_CHANGE_EVENT = "stayon-theme-change";
/** Page background per theme (globals.css canvas), used for the mobile browser bar. */
export const THEME_COLORS: Record<Theme, string> = { light: "#f8f8fc", dark: "#121126" };
const DARK_QUERY = "(prefers-color-scheme: dark)";

/** Any stored value -> a known preference; unknown or missing means "Theo máy". */
export function parseThemePreference(value: unknown): ThemePreference {
  return THEME_PREFERENCES.includes(value as ThemePreference)
    ? (value as ThemePreference)
    : DEFAULT_THEME_PREFERENCE;
}

export function resolveTheme(preference: ThemePreference, systemIsDark: boolean): Theme {
  if (preference === "system") return systemIsDark ? "dark" : "light";
  return preference;
}

/** The saved preference; "Theo máy" when storage is blocked (private mode, disabled cookies…). */
export function readThemePreference(): ThemePreference {
  try {
    return parseThemePreference(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME_PREFERENCE;
  }
}

/** Save the preference (best effort) and tell this tab's listeners. */
export function saveThemePreference(preference: ThemePreference): void {
  try {
    if (preference === DEFAULT_THEME_PREFERENCE) {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    }
  } catch {
    // Storage blocked: the choice still applies until the page is closed.
  }
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

export function systemPrefersDark(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(DARK_QUERY).matches;
}

/** Show `theme`: globals.css switches every colour on html[data-theme]; the browser bar follows. */
export function applyTheme(theme: Theme): void {
  document.documentElement.setAttribute("data-theme", theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[theme]);
}

/** Apply what the saved preference and the device setting say right now. */
export function applySavedTheme(): void {
  applyTheme(resolveTheme(readThemePreference(), systemPrefersDark()));
}

/**
 * Runs in <head> while the HTML is parsed, before the first paint, so a dark page never flashes
 * white. Same rules as `applySavedTheme`, written as plain ES5 because it isn't bundled.
 */
export const THEME_SCRIPT = `(function(){var d=document.documentElement,p;try{p=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)})}catch(e){}var k=p==="dark"||(p!=="light"&&!!window.matchMedia&&window.matchMedia(${JSON.stringify(
  DARK_QUERY,
)}).matches);d.setAttribute("data-theme",k?"dark":"light")})()`;

/** Subscribe to anything that can change the shown theme: this tab, other tabs, the device. */
export function subscribeToThemeChanges(onChange: () => void): () => void {
  const media = typeof window.matchMedia === "function" ? window.matchMedia(DARK_QUERY) : null;
  media?.addEventListener("change", onChange);
  window.addEventListener("storage", onChange);
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  return () => {
    media?.removeEventListener("change", onChange);
    window.removeEventListener("storage", onChange);
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
  };
}

/** The theme on screen now: the saved choice, or the device setting for "Theo máy". */
export function getShownTheme(): Theme {
  return resolveTheme(readThemePreference(), systemPrefersDark());
}

/** The ☀ / ☾ button (Task 11.2): save the opposite of what is shown, leaving "Theo máy". */
export function toggleTheme(): void {
  saveThemePreference(getShownTheme() === "dark" ? "light" : "dark");
}
