"use client";

import { useSyncExternalStore } from "react";

import { Icon } from "@/components/ui/Icon";
import {
  DEFAULT_THEME_PREFERENCE,
  type ThemePreference,
  readThemePreference,
  saveThemePreference,
  subscribeToThemeChanges,
} from "@/lib/theme/theme";

const OPTIONS: { value: ThemePreference; label: string; hint: string }[] = [
  { value: "light", label: "Sáng", hint: "Luôn dùng nền sáng." },
  { value: "dark", label: "Tối", hint: "Dịu mắt khi trời tối." },
  { value: "system", label: "Theo máy", hint: "Đổi theo cài đặt sáng / tối của thiết bị." },
];

/**
 * Cài đặt → Giao diện (Task 11.1): Sáng / Tối / Theo máy, saved in this browser. A click applies
 * at once (ThemeSync in the root layout reacts to the change event); no save button.
 */
export function ThemeSettings() {
  const preference = useSyncExternalStore(
    subscribeToThemeChanges,
    readThemePreference,
    () => DEFAULT_THEME_PREFERENCE,
  );

  return (
    <section
      aria-labelledby="theme-settings-title"
      className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 sm:p-6"
    >
      <div>
        <h2 id="theme-settings-title" className="text-lg font-semibold">
          Giao diện
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Chọn nền sáng hoặc tối. Lưu riêng trên thiết bị / trình duyệt này.
        </p>
      </div>

      <fieldset>
        <legend className="sr-only">Chế độ màu</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {OPTIONS.map((option) => (
            <label key={option.value} className="cursor-pointer">
              <input
                type="radio"
                name="theme"
                value={option.value}
                checked={preference === option.value}
                onChange={() => saveThemePreference(option.value)}
                className="peer sr-only"
              />
              <span className="flex h-full flex-col gap-1 rounded-xl border border-line bg-surface px-4 py-3 transition-colors peer-checked:border-brand-500 peer-checked:bg-brand-50 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-500 hover:border-brand-300">
                <span className="flex items-center gap-2 font-semibold">
                  <Icon
                    name="tick"
                    className={`size-4 text-brand-700 ${preference === option.value ? "" : "invisible"}`}
                  />
                  {option.label}
                </span>
                <span className="text-sm text-ink-muted">{option.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </section>
  );
}
