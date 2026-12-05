"use client";

import { useSyncExternalStore } from "react";

import { Icon } from "@/components/ui/Icon";
import { type Theme, getShownTheme, subscribeToThemeChanges, toggleTheme } from "@/lib/theme/theme";

/** Unknown while the server renders: the theme lives in this browser only. */
const getServerTheme = (): Theme | null => null;

/**
 * The ☀ / ☾ button (Task 11.2): one click switches Sáng ↔ Tối and saves it like Cài đặt → Giao
 * diện does. The icon appears once the page runs in the browser; the button keeps its size so
 * nothing moves.
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const shown = useSyncExternalStore(subscribeToThemeChanges, getShownTheme, getServerTheme);
  const label =
    shown === "dark"
      ? "Chuyển sang giao diện sáng"
      : shown === "light"
        ? "Chuyển sang giao diện tối"
        : "Đổi giao diện sáng / tối";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={`grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-ink-muted transition-colors hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${className}`}
    >
      {shown && <Icon name={shown === "dark" ? "sun" : "moon"} className="size-5" />}
    </button>
  );
}
