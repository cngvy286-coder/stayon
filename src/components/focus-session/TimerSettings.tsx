"use client";

import { useState } from "react";

import {
  MAX_MINUTES,
  MIN_MINUTES,
  PHASE_LABELS,
  type PomodoroDurations,
  type PomodoroPhase,
  parseMinutes,
} from "@/lib/focus/pomodoro";

type TimerSettingsProps = {
  durations: PomodoroDurations;
  onChange: (durations: PomodoroDurations) => void;
};

const PHASES: PomodoroPhase[] = ["focus", "shortBreak", "longBreak"];

/** "Cài đặt hẹn giờ": minutes for each phase, saved as soon as a valid number is typed. */
export function TimerSettings({ durations, onChange }: TimerSettingsProps) {
  // What the user is typing (may be empty or invalid for a moment).
  const [draft, setDraft] = useState<Partial<Record<PomodoroPhase, string>>>({});

  const update = (phase: PomodoroPhase, value: string) => {
    setDraft((current) => ({ ...current, [phase]: value }));
    const minutes = parseMinutes(value);
    if (minutes !== null) onChange({ ...durations, [phase]: minutes });
  };

  return (
    <details className="group rounded-2xl bg-white/10 px-4 py-3">
      <summary className="cursor-pointer text-sm font-semibold select-none">
        Cài đặt hẹn giờ
      </summary>
      <div className="mt-3 grid grid-cols-3 gap-3">
        {PHASES.map((phase) => {
          const value = draft[phase] ?? String(durations[phase]);
          const invalid = parseMinutes(value) === null;
          return (
            <label key={phase} className="flex flex-col gap-1 text-xs text-white/80">
              {PHASE_LABELS[phase]} (phút)
              <input
                type="number"
                inputMode="numeric"
                min={MIN_MINUTES}
                max={MAX_MINUTES}
                value={value}
                onChange={(event) => update(phase, event.target.value)}
                aria-invalid={invalid}
                className="h-10 rounded-lg border border-white/20 bg-white/10 px-2 text-base font-semibold text-white tabular-nums focus:border-white focus:outline-none aria-[invalid=true]:border-rose-300"
              />
            </label>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-white/70">
        Từ {MIN_MINUTES} đến {MAX_MINUTES} phút. Áp dụng cho lượt chưa bắt đầu; được nhớ trên trình
        duyệt này.
      </p>
    </details>
  );
}
