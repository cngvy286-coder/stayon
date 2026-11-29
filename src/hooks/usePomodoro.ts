"use client";

import { useCallback, useEffect, useReducer, useState } from "react";

import {
  INITIAL_POMODORO,
  type PomodoroDurations,
  pomodoroReducer,
  remainingMs,
} from "@/lib/focus/pomodoro";

const TICK_MS = 250;

/**
 * Pomodoro timer state plus a clock that re-renders a few times a second while it runs.
 * Durations come from the caller (saved settings), so changing them applies to any phase
 * that has not started yet.
 */
export function usePomodoro(durations: PomodoroDurations) {
  const [state, dispatch] = useReducer(pomodoroReducer, INITIAL_POMODORO);
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!state.running) return;
    const id = setInterval(() => {
      const current = Date.now();
      setNow(current);
      dispatch({ type: "tick", now: current, durations });
    }, TICK_MS);
    return () => clearInterval(id);
  }, [state.running, durations]);

  const start = useCallback(() => {
    const current = Date.now();
    setNow(current);
    dispatch({ type: "start", now: current, durations });
  }, [durations]);
  const pause = useCallback(() => dispatch({ type: "pause", now: Date.now() }), []);
  const skip = useCallback(() => dispatch({ type: "skip", durations }), [durations]);
  const reset = useCallback(() => dispatch({ type: "reset" }), []);

  return {
    state,
    remaining: remainingMs(state, now, durations),
    start,
    pause,
    skip,
    reset,
  };
}
