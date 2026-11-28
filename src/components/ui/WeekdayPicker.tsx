"use client";

import { isoWeekdayLabel } from "@/lib/utils/date";
import { ISO_WEEKDAYS } from "@/types/event";

const WEEKDAY_NAMES = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ nhật"];

const PRESETS = [
  { label: "T2–T6", days: [1, 2, 3, 4, 5] },
  { label: "Cuối tuần", days: [6, 7] },
  { label: "Mỗi ngày", days: [1, 2, 3, 4, 5, 6, 7] },
];

type WeekdayPickerProps = {
  /** Used for the label / error ids. */
  id: string;
  label: string;
  /** Form field name; one value (1–7) is submitted per ticked weekday. */
  name: string;
  value: ReadonlySet<number>;
  onChange: (next: Set<number>) => void;
  error?: string;
  /** Show quick buttons ("T2–T6", "Cuối tuần", "Mỗi ngày"). */
  presets?: boolean;
};

/** Weekday toggles T2 … CN (ISO 1–7), shared by repeating events and focus rules. */
export function WeekdayPicker({
  id,
  label,
  name,
  value,
  onChange,
  error,
  presets = false,
}: WeekdayPickerProps) {
  const toggle = (day: number) => {
    const next = new Set(value);
    if (next.has(day)) next.delete(day);
    else next.add(day);
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span id={`${id}-label`} className="text-sm font-medium">
        {label}
      </span>
      <div
        role="group"
        aria-labelledby={`${id}-label`}
        aria-describedby={error ? `${id}-error` : undefined}
        className="flex flex-wrap gap-1.5"
      >
        {ISO_WEEKDAYS.map((day) => (
          <label key={day} className="cursor-pointer">
            <input
              type="checkbox"
              name={name}
              value={day}
              checked={value.has(day)}
              onChange={() => toggle(day)}
              aria-label={WEEKDAY_NAMES[day - 1]}
              className="peer sr-only"
            />
            <span className="grid h-9 min-w-10 place-items-center rounded-lg border border-line bg-surface px-2 text-sm font-semibold text-ink-muted transition-colors peer-checked:border-brand-600 peer-checked:bg-brand-600 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-500">
              {isoWeekdayLabel(day)}
            </span>
          </label>
        ))}
      </div>
      {presets && (
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => onChange(new Set(preset.days))}
              className="rounded-full border border-line px-2.5 py-1 text-xs font-medium text-ink-muted hover:border-brand-300 hover:text-brand-700"
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}
