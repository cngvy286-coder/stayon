/**
 * Pomodoro timer logic, kept pure so it is easy to test.
 *
 * The timer counts down to an end time (`endsAt`) instead of subtracting one second per tick,
 * so it stays correct when the browser slows timers in a hidden tab.
 */

export type PomodoroPhase = "focus" | "shortBreak" | "longBreak";

/** Minutes for each phase. */
export type PomodoroDurations = Record<PomodoroPhase, number>;

export const DEFAULT_DURATIONS: PomodoroDurations = { focus: 25, shortBreak: 5, longBreak: 15 };
export const MIN_MINUTES = 1;
export const MAX_MINUTES = 90;
/** A long break comes after this many finished focus sessions. */
export const FOCUS_SESSIONS_PER_LONG_BREAK = 4;

export const PHASE_LABELS: Record<PomodoroPhase, string> = {
  focus: "Tập trung",
  shortBreak: "Nghỉ ngắn",
  longBreak: "Nghỉ dài",
};

export type PomodoroState = {
  phase: PomodoroPhase;
  /** Focus sessions finished so far (skipped ones don't count). */
  completedFocus: number;
  running: boolean;
  /** When the running phase ends (ms since epoch); null while paused or idle. */
  endsAt: number | null;
  /** Time left when paused; null = the phase has not started (its full duration is left). */
  remainingMs: number | null;
  /** Increases each time a phase runs out on its own (used to ring the chime once). */
  finishedCount: number;
  lastFinished: PomodoroPhase | null;
};

export type PomodoroAction =
  | { type: "start"; now: number; durations: PomodoroDurations }
  | { type: "pause"; now: number }
  | { type: "tick"; now: number; durations: PomodoroDurations }
  | { type: "skip"; durations: PomodoroDurations }
  | { type: "reset" };

export const INITIAL_POMODORO: PomodoroState = {
  phase: "focus",
  completedFocus: 0,
  running: false,
  endsAt: null,
  remainingMs: null,
  finishedCount: 0,
  lastFinished: null,
};

export function phaseMs(phase: PomodoroPhase, durations: PomodoroDurations): number {
  return durations[phase] * 60_000;
}

/** Time left in the current phase at `now`. */
export function remainingMs(
  state: PomodoroState,
  now: number,
  durations: PomodoroDurations,
): number {
  if (state.running && state.endsAt !== null) return Math.max(0, state.endsAt - now);
  return state.remainingMs ?? phaseMs(state.phase, durations);
}

/** The phase after the current one ends. */
function nextPhase(state: PomodoroState, countFocus: boolean): Partial<PomodoroState> {
  if (state.phase !== "focus") return { phase: "focus" };
  const completedFocus = state.completedFocus + (countFocus ? 1 : 0);
  const longBreak =
    countFocus && completedFocus > 0 && completedFocus % FOCUS_SESSIONS_PER_LONG_BREAK === 0;
  return { phase: longBreak ? "longBreak" : "shortBreak", completedFocus };
}

/** Move to the next phase and wait there for "Bắt đầu". */
function finish(state: PomodoroState, ranOut: boolean): PomodoroState {
  return {
    ...state,
    ...nextPhase(state, ranOut),
    running: false,
    endsAt: null,
    remainingMs: null,
    finishedCount: ranOut ? state.finishedCount + 1 : state.finishedCount,
    lastFinished: ranOut ? state.phase : state.lastFinished,
  };
}

export function pomodoroReducer(state: PomodoroState, action: PomodoroAction): PomodoroState {
  switch (action.type) {
    case "start": {
      if (state.running) return state;
      const left = state.remainingMs ?? phaseMs(state.phase, action.durations);
      return { ...state, running: true, endsAt: action.now + left, remainingMs: left };
    }
    case "pause": {
      if (!state.running || state.endsAt === null) return state;
      return {
        ...state,
        running: false,
        endsAt: null,
        remainingMs: Math.max(0, state.endsAt - action.now),
      };
    }
    case "tick": {
      if (!state.running || state.endsAt === null || action.now < state.endsAt) return state;
      return finish(state, true);
    }
    case "skip":
      return finish(state, false);
    case "reset":
      return { ...state, running: false, endsAt: null, remainingMs: null };
  }
}

/** "mm:ss" with whole seconds rounded up, so 24:59.2 shows as 25:00 → 24:59 a moment later. */
export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** A whole number of minutes within 1–90, or null. */
export function parseMinutes(value: unknown): number | null {
  const minutes = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (typeof minutes !== "number" || !Number.isInteger(minutes)) return null;
  return minutes >= MIN_MINUTES && minutes <= MAX_MINUTES ? minutes : null;
}

/** Durations saved in the browser; anything invalid falls back to the default for that phase. */
export function parseDurations(raw: string | null): PomodoroDurations {
  if (!raw) return DEFAULT_DURATIONS;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return DEFAULT_DURATIONS;
  }
  const saved = (typeof data === "object" && data !== null ? data : {}) as Record<string, unknown>;
  return {
    focus: parseMinutes(saved.focus) ?? DEFAULT_DURATIONS.focus,
    shortBreak: parseMinutes(saved.shortBreak) ?? DEFAULT_DURATIONS.shortBreak,
    longBreak: parseMinutes(saved.longBreak) ?? DEFAULT_DURATIONS.longBreak,
  };
}

/** What to say when a phase runs out. */
export function phaseEndMessage(
  finished: PomodoroPhase,
  next: PomodoroPhase,
  durations: PomodoroDurations,
) {
  if (finished === "focus") {
    return {
      title: "Hết giờ tập trung 🎉",
      body: `Nghỉ ${durations[next]} phút nhé. Bấm Bắt đầu khi bạn sẵn sàng.`,
    };
  }
  return {
    title: "Hết giờ nghỉ",
    body: `Quay lại tập trung ${durations.focus} phút nào.`,
  };
}
