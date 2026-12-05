"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";

import { recordFocusSession, setTaskStatus } from "@/app/(app)/tasks/actions";
import { Alert } from "@/components/ui/Alert";
import { Icon } from "@/components/ui/Icon";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { usePomodoro } from "@/hooks/usePomodoro";
import { playChime } from "@/lib/focus/chime";
import {
  PHASE_LABELS,
  type PomodoroDurations,
  formatClock,
  parseDurations,
  phaseEndMessage,
} from "@/lib/focus/pomodoro";
import type { BlockRule } from "@/types/blockRule";
import type { Task } from "@/types/task";

import { ActiveBlocksList } from "./ActiveBlocksList";
import { PomodoroTimer } from "./PomodoroTimer";
import { TimerSettings } from "./TimerSettings";

export const DURATIONS_KEY = "stayon:pomodoro-durations";

type FocusSessionProps = {
  task: Pick<Task, "id" | "title" | "note" | "status">;
  rules: BlockRule[];
  nowIso: string;
  timeZone: string;
  /** For tests: the end-of-phase chime. */
  chime?: () => void;
};

/** Typing in a field or pressing a button shouldn't also trigger the keyboard shortcuts. */
function isInteractive(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A|SUMMARY)$/.test(target.tagName))
  );
}

/**
 * The focus screen: one task, a Pomodoro timer, and what is blocked now.
 * It covers the whole window and can go full screen.
 */
export function FocusSession({
  task,
  rules,
  nowIso,
  timeZone,
  chime = playChime,
}: FocusSessionProps) {
  const router = useRouter();
  const screen = useRef<HTMLDivElement>(null);
  const fullscreen = useFullscreen(screen);
  const [savedDurations, saveDurations] = useLocalStorage(DURATIONS_KEY);
  const durations = useMemo(() => parseDurations(savedDurations), [savedDurations]);
  const timer = usePomodoro(durations);
  const { state, remaining, start, pause } = timer;
  const [error, setError] = useState<string | null>(null);
  const [finishing, startFinishing] = useTransition();
  const [saveNote, setSaveNote] = useState<string | null>(null);

  // Starting a session means working on the task now.
  const markedDoing = useRef(false);
  useEffect(() => {
    if (task.status !== "todo" || markedDoing.current) return;
    markedDoing.current = true;
    void setTaskStatus(task.id, "doing");
  }, [task.id, task.status]);

  // A phase ran out: ring and, if allowed earlier (reminders), show a browser notification.
  const announced = useRef(0);
  useEffect(() => {
    if (state.finishedCount === announced.current || !state.lastFinished) return;
    announced.current = state.finishedCount;
    chime();
    // A finished focus phase counts towards Thống kê (Task 9.2). Breaks don't.
    if (state.lastFinished === "focus") {
      void recordFocusSession(task.id, durations.focus)
        .then((result) => setSaveNote(result.ok ? null : result.message))
        .catch(() => setSaveNote("Chưa lưu được phiên tập trung này vào Thống kê."));
    }
    const message = phaseEndMessage(state.lastFinished, state.phase, durations);
    if ("Notification" in window && Notification.permission === "granted") {
      try {
        new Notification(message.title, { body: message.body, tag: "stayon-pomodoro" });
      } catch {
        // Some browsers only allow notifications from a service worker; the chime is enough.
      }
    }
  }, [state.finishedCount, state.lastFinished, state.phase, durations, chime, task.id]);

  // Time left in the tab title, so it is visible from other tabs.
  useEffect(() => {
    const original = document.title;
    return () => {
      document.title = original;
    };
  }, []);
  useEffect(() => {
    document.title = `${formatClock(remaining)} · ${PHASE_LABELS[state.phase]} · STAYON`;
  }, [remaining, state.phase]);

  // Leaving the screen also leaves full screen.
  useEffect(
    () => () => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    },
    [],
  );

  const toggleTimer = useCallback(
    () => (state.running ? pause() : start()),
    [state.running, pause, start],
  );
  const { toggle: toggleFullscreen, supported: canFullscreen } = fullscreen;

  // Space: start / pause. F: full screen.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isInteractive(event.target)) return;
      if (event.code === "Space") {
        event.preventDefault();
        toggleTimer();
      } else if (event.key.toLowerCase() === "f" && canFullscreen) {
        void toggleFullscreen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleTimer, toggleFullscreen, canFullscreen]);

  const finishTask = () => {
    setError(null);
    startFinishing(async () => {
      const result = await setTaskStatus(task.id, "done");
      if (result.ok) router.push("/tasks");
      else setError(result.message);
    });
  };

  const notice =
    state.lastFinished && !state.running && state.remainingMs === null && state.finishedCount > 0
      ? phaseEndMessage(state.lastFinished, state.phase, durations).title
      : null;
  const onBreak = state.phase !== "focus";

  return (
    <div
      ref={screen}
      className={`fixed inset-0 z-40 overflow-y-auto text-white transition-colors duration-700 ${
        onBreak
          ? "bg-linear-to-br from-night-teal-900 via-night-teal-800 to-night"
          : "bg-linear-to-br from-night via-night-brand-900 to-night-brand-800"
      }`}
    >
      <div className="mx-auto flex min-h-full max-w-5xl flex-col gap-8 px-4 py-5 sm:px-8 sm:py-6">
        <header className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-white/80">
            <span className="grid size-7 place-items-center rounded-lg bg-white/15">
              <Icon name="check" className="size-4" />
            </span>
            STAYON · Phiên tập trung
          </p>
          <div className="flex items-center gap-2">
            {canFullscreen && (
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-white/10 px-3 text-sm font-semibold hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
              >
                <Icon name={fullscreen.isFullscreen ? "minimize" : "maximize"} className="size-4" />
                {fullscreen.isFullscreen ? "Vừa cửa sổ" : "Toàn màn hình"}
              </button>
            )}
            <Link
              href="/tasks"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-white/10 px-3 text-sm font-semibold hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
            >
              <Icon name="close" className="size-4" />
              Thoát
            </Link>
          </div>
        </header>

        <section
          aria-label="Việc đang làm"
          className="flex flex-1 flex-col items-center justify-center gap-8"
        >
          <div className="flex max-w-2xl flex-col items-center gap-2 text-center">
            <p className="text-sm text-white/70">Bạn đang làm</p>
            <h1 className="text-2xl font-bold tracking-tight break-words sm:text-3xl">
              {task.title}
            </h1>
            {task.note && <p className="text-white/75">{task.note}</p>}
          </div>

          <PomodoroTimer
            state={state}
            remaining={remaining}
            notice={notice}
            onStart={start}
            onPause={pause}
            onSkip={timer.skip}
            onReset={timer.reset}
          />

          {saveNote && (
            <p aria-live="polite" className="text-sm text-night-amber-200">
              {saveNote} Đồng hồ vẫn chạy bình thường.
            </p>
          )}
          {error && (
            <div className="w-full max-w-md text-ink">
              <Alert tone="error">{error}</Alert>
            </div>
          )}
          <button
            type="button"
            onClick={finishTask}
            disabled={finishing}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-teal-500 px-5 text-sm font-semibold text-white shadow-sm hover:bg-teal-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-60"
          >
            <Icon name="tick" className="size-4" />
            {finishing ? "Đang lưu…" : "Xong việc"}
          </button>
        </section>

        <div className="grid gap-3 md:grid-cols-2">
          <ActiveBlocksList rules={rules} nowIso={nowIso} timeZone={timeZone} />
          <div className="flex flex-col gap-3">
            <TimerSettings
              durations={durations}
              onChange={(next: PomodoroDurations) => saveDurations(JSON.stringify(next))}
            />
            <p className="px-1 text-xs text-white/60">
              Phím tắt: <kbd className="font-semibold">Space</kbd> bắt đầu / tạm dừng
              {canFullscreen && (
                <>
                  , <kbd className="font-semibold">F</kbd> toàn màn hình
                </>
              )}
              .
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
