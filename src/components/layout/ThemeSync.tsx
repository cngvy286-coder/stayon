"use client";

import { useLayoutEffect } from "react";

import { applySavedTheme, subscribeToThemeChanges } from "@/lib/theme/theme";

/**
 * Keeps html[data-theme] right after the first paint (Task 11.1): the inline script in the root
 * layout sets it before paint, this follows later changes — the device switching light/dark while
 * on "Theo máy", another tab, or Cài đặt. It also restores the attribute after React's development
 * remount clears it. Renders nothing.
 */
export function ThemeSync() {
  useLayoutEffect(() => {
    applySavedTheme();
    return subscribeToThemeChanges(applySavedTheme);
  }, []);
  return null;
}
