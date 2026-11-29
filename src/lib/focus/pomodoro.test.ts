import { describe, expect, it } from "vitest";

import {
  DEFAULT_DURATIONS,
  INITIAL_POMODORO,
  type PomodoroAction,
  type PomodoroState,
  formatClock,
  parseDurations,
  parseMinutes,
  phaseEndMessage,
  pomodoroReducer,
  remainingMs,
} from "./pomodoro";

const D = DEFAULT_DURATIONS;
const MIN = 60_000;
const T0 = 1_000_000;

function run(actions: PomodoroAction[], from: PomodoroState = INITIAL_POMODORO) {
  return actions.reduce(pomodoroReducer, from);
}

/** Run one focus phase to the end. */
function finishFocus(state: PomodoroState, at: number) {
  return run(
    [
      { type: "start", now: at, durations: D },
      { type: "tick", now: at + 25 * MIN, durations: D },
    ],
    state,
  );
}

describe("pomodoroReducer", () => {
  it("starts at 25:00 and counts down from the end time", () => {
    expect(remainingMs(INITIAL_POMODORO, T0, D)).toBe(25 * MIN);

    const running = run([{ type: "start", now: T0, durations: D }]);
    expect(running.running).toBe(true);
    expect(remainingMs(running, T0 + 90_000, D)).toBe(25 * MIN - 90_000);
  });

  it("keeps the time left across pause and resume", () => {
    const paused = run([
      { type: "start", now: T0, durations: D },
      { type: "pause", now: T0 + 10 * MIN },
    ]);
    expect(paused.running).toBe(false);
    // Time passing while paused changes nothing.
    expect(remainingMs(paused, T0 + 60 * MIN, D)).toBe(15 * MIN);

    const resumed = run([{ type: "start", now: T0 + 60 * MIN, durations: D }], paused);
    expect(remainingMs(resumed, T0 + 65 * MIN, D)).toBe(10 * MIN);
  });

  it("does nothing on a tick before the end", () => {
    const running = run([{ type: "start", now: T0, durations: D }]);
    expect(pomodoroReducer(running, { type: "tick", now: T0 + MIN, durations: D })).toBe(running);
  });

  it("moves to a short break when focus runs out, and waits for Bắt đầu", () => {
    const state = finishFocus(INITIAL_POMODORO, T0);
    expect(state).toMatchObject({
      phase: "shortBreak",
      completedFocus: 1,
      running: false,
      finishedCount: 1,
      lastFinished: "focus",
    });
    expect(remainingMs(state, T0 + 999 * MIN, D)).toBe(5 * MIN);
  });

  it("gives a long break after the 4th focus session, then back to focus", () => {
    let state = INITIAL_POMODORO;
    let at = T0;
    for (let i = 0; i < 3; i++) {
      state = finishFocus(state, at);
      expect(state.phase).toBe("shortBreak");
      state = pomodoroReducer(state, { type: "skip", durations: D });
      expect(state.phase).toBe("focus");
      at += 30 * MIN;
    }
    state = finishFocus(state, at);
    expect(state.phase).toBe("longBreak");
    expect(state.completedFocus).toBe(4);
    expect(remainingMs(state, at, D)).toBe(15 * MIN);
  });

  it("skips without counting the session or ringing", () => {
    const state = run([
      { type: "start", now: T0, durations: D },
      { type: "skip", durations: D },
    ]);
    expect(state).toMatchObject({
      phase: "shortBreak",
      completedFocus: 0,
      running: false,
      finishedCount: 0,
    });
  });

  it("resets the current phase to its full length", () => {
    const state = run([{ type: "start", now: T0, durations: D }, { type: "reset" }]);
    expect(state.running).toBe(false);
    expect(state.phase).toBe("focus");
    expect(remainingMs(state, T0 + 5 * MIN, D)).toBe(25 * MIN);
  });

  it("uses new durations for a phase that has not started", () => {
    const short = { ...D, focus: 1 };
    expect(remainingMs(INITIAL_POMODORO, T0, short)).toBe(MIN);
    const running = run([{ type: "start", now: T0, durations: short }]);
    expect(pomodoroReducer(running, { type: "tick", now: T0 + MIN, durations: short }).phase).toBe(
      "shortBreak",
    );
  });
});

describe("formatClock", () => {
  it("shows minutes and seconds, rounding seconds up", () => {
    expect(formatClock(25 * MIN)).toBe("25:00");
    expect(formatClock(25 * MIN - 800)).toBe("25:00");
    expect(formatClock(25 * MIN - 1000)).toBe("24:59");
    expect(formatClock(9_000)).toBe("00:09");
    expect(formatClock(90 * MIN)).toBe("90:00");
    expect(formatClock(-5)).toBe("00:00");
  });
});

describe("durations", () => {
  it("accepts whole minutes from 1 to 90", () => {
    expect(parseMinutes(1)).toBe(1);
    expect(parseMinutes("90")).toBe(90);
    expect(parseMinutes(0)).toBeNull();
    expect(parseMinutes(91)).toBeNull();
    expect(parseMinutes(2.5)).toBeNull();
    expect(parseMinutes("")).toBeNull();
    expect(parseMinutes("abc")).toBeNull();
  });

  it("reads saved durations and repairs bad values", () => {
    expect(parseDurations(null)).toEqual(D);
    expect(parseDurations("not json")).toEqual(D);
    expect(parseDurations('{"focus":50,"shortBreak":10,"longBreak":30}')).toEqual({
      focus: 50,
      shortBreak: 10,
      longBreak: 30,
    });
    expect(parseDurations('{"focus":500,"shortBreak":"x"}')).toEqual(D);
  });
});

describe("phaseEndMessage", () => {
  it("tells the user what comes next", () => {
    expect(phaseEndMessage("focus", "shortBreak", D).body).toContain("Nghỉ 5 phút");
    expect(phaseEndMessage("focus", "longBreak", D).body).toContain("Nghỉ 15 phút");
    expect(phaseEndMessage("shortBreak", "focus", D).body).toContain("tập trung 25 phút");
  });
});
