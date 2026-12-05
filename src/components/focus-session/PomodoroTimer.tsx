"use client";

import { Icon } from "@/components/ui/Icon";
import {
  FOCUS_SESSIONS_PER_LONG_BREAK,
  PHASE_LABELS,
  type PomodoroState,
  formatClock,
} from "@/lib/focus/pomodoro";

type PomodoroTimerProps = {
  state: PomodoroState;
  remaining: number;
  /** Shown above the clock when a phase just ran out, e.g. "Hết giờ tập trung 🎉". */
  notice: string | null;
  onStart: () => void;
  onPause: () => void;
  onSkip: () => void;
  onReset: () => void;
};

const controlClasses =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/** The big countdown with Bắt đầu / Tạm dừng, Bỏ qua and Đặt lại. */
export function PomodoroTimer({
  state,
  remaining,
  notice,
  onStart,
  onPause,
  onSkip,
  onReset,
}: PomodoroTimerProps) {
  const session = (state.completedFocus % FOCUS_SESSIONS_PER_LONG_BREAK) + 1;
  const label =
    state.phase === "focus"
      ? `Phiên ${session}/${FOCUS_SESSIONS_PER_LONG_BREAK} · ${PHASE_LABELS.focus}`
      : PHASE_LABELS[state.phase];

  return (
    <section aria-label="Đồng hồ Pomodoro" className="flex flex-col items-center gap-5 text-center">
      {notice && (
        <p role="status" className="rounded-full bg-white/15 px-4 py-1.5 text-sm font-semibold">
          {notice}
        </p>
      )}
      <p className="text-sm font-semibold tracking-wide text-white/80 uppercase">{label}</p>
      <p
        role="timer"
        aria-label={`Còn lại ${formatClock(remaining)}`}
        className="text-7xl font-bold tracking-tight tabular-nums sm:text-8xl md:text-9xl"
      >
        {formatClock(remaining)}
      </p>

      <div className="flex flex-wrap items-center justify-center gap-2">
        {state.running ? (
          <button
            type="button"
            onClick={onPause}
            className={`${controlClasses} min-w-36 bg-white text-night hover:bg-white/90`}
          >
            <Icon name="pause" className="size-4" />
            Tạm dừng
          </button>
        ) : (
          <button
            type="button"
            onClick={onStart}
            className={`${controlClasses} min-w-36 bg-white text-night hover:bg-white/90`}
          >
            <Icon name="play" className="size-4" />
            {state.remainingMs === null ? "Bắt đầu" : "Tiếp tục"}
          </button>
        )}
        <button
          type="button"
          onClick={onSkip}
          className={`${controlClasses} bg-white/10 text-white hover:bg-white/20`}
        >
          <Icon name="skip" className="size-4" />
          Bỏ qua
        </button>
        <button
          type="button"
          onClick={onReset}
          className={`${controlClasses} bg-white/10 text-white hover:bg-white/20`}
        >
          <Icon name="reset" className="size-4" />
          Đặt lại
        </button>
      </div>
    </section>
  );
}
