"use client";

import { type FormEvent, useId, useOptimistic, useRef, useState, useTransition } from "react";

import { addTaskStep, deleteTaskStep, toggleTaskStep } from "@/app/(app)/tasks/actions";
import { ProgressBar } from "@/components/dashboard/ProgressBar";
import { Icon } from "@/components/ui/Icon";
import { MAX_TASK_STEPS, taskStepTitleSchema } from "@/lib/validation/taskStep";
import type { TaskStep } from "@/types/task";

type TaskStepsProps = {
  taskId: string;
  taskTitle: string;
  steps: TaskStep[];
};

type StepChange =
  | { type: "add"; step: TaskStep }
  | { type: "toggle"; id: string; done: boolean }
  | { type: "delete"; id: string };

/** Ids of steps that exist only on screen until the server answers. */
const TEMP_PREFIX = "temp-";

function applyChange(steps: TaskStep[], change: StepChange): TaskStep[] {
  switch (change.type) {
    case "add":
      return [...steps, change.step];
    case "toggle":
      return steps.map((step) => (step.id === change.id ? { ...step, done: change.done } : step));
    case "delete":
      return steps.filter((step) => step.id !== change.id);
  }
}

/**
 * The checklist of one task (Task 10.1): "2/5 bước" with a small progress bar, and a list that
 * opens below the task to tick, delete and add steps. Changes show at once (optimistic) while the
 * Server Action saves them; on failure the list goes back and a short error is shown.
 */
export function TaskSteps({ taskId, taskTitle, steps }: TaskStepsProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [shown, change] = useOptimistic(steps, applyChange);
  const tempCount = useRef(0);

  const total = shown.length;
  const doneCount = shown.filter((step) => step.done).length;
  const full = total >= MAX_TASK_STEPS;

  const save = (
    optimistic: StepChange,
    action: () => Promise<{ ok: boolean; message?: string }>,
  ) => {
    setError(null);
    startTransition(async () => {
      change(optimistic);
      const result = await action();
      if (!result.ok) setError(result.message ?? "Đã có lỗi. Vui lòng thử lại.");
    });
  };

  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = taskStepTitleSchema.safeParse(draft);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? null);
      return;
    }
    if (full) {
      setError(`Mỗi việc có tối đa ${MAX_TASK_STEPS} bước.`);
      return;
    }
    const title = parsed.data;
    tempCount.current += 1;
    const step = {
      id: `${TEMP_PREFIX}${tempCount.current}`,
      title,
      done: false,
      position: (shown.at(-1)?.position ?? 0) + 1,
    };
    setDraft("");
    save({ type: "add", step }, () => addTaskStep(taskId, title));
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3 text-sm">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={listId}
          aria-label={`${total === 0 ? "Các bước" : `${doneCount}/${total} bước`}: ${taskTitle}`}
          className="inline-flex cursor-pointer items-center gap-1 rounded-md font-medium text-ink-muted tabular-nums hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
        >
          <Icon name="check" className="size-3.5" />
          {total === 0 ? "Các bước" : `${doneCount}/${total} bước`}
          <span
            aria-hidden="true"
            className={`text-xs transition-transform ${open ? "rotate-90" : ""}`}
          >
            ›
          </span>
        </button>
        {total > 0 && (
          <div className="w-24">
            <ProgressBar
              percent={Math.round((doneCount / total) * 100)}
              label={`Tiến độ các bước: ${taskTitle}`}
            />
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}

      {open && (
        <div id={listId} className="flex flex-col gap-2 rounded-lg bg-brand-50/50 p-2">
          {total > 0 && (
            <ul className="flex flex-col gap-1" aria-label={`Các bước: ${taskTitle}`}>
              {shown.map((step) => {
                const pending = step.id.startsWith(TEMP_PREFIX);
                return (
                  <li key={step.id} className="group flex items-start gap-2 rounded-md px-1 py-1">
                    <input
                      type="checkbox"
                      checked={step.done}
                      disabled={pending}
                      onChange={() =>
                        save({ type: "toggle", id: step.id, done: !step.done }, () =>
                          toggleTaskStep(step.id, !step.done),
                        )
                      }
                      aria-label={`Xong bước: ${step.title}`}
                      className="mt-0.5 size-4 shrink-0 cursor-pointer accent-teal-600 disabled:cursor-wait"
                    />
                    <span
                      className={`min-w-0 flex-1 text-sm break-words ${step.done ? "text-ink-muted line-through" : ""} ${pending ? "opacity-60" : ""}`}
                    >
                      {step.title}
                    </span>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        save({ type: "delete", id: step.id }, () => deleteTaskStep(step.id))
                      }
                      aria-label={`Xóa bước: ${step.title}`}
                      className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-ink-muted hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-brand-500 disabled:cursor-wait"
                    >
                      <Icon name="close" className="size-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {full ? (
            <p className="px-1 text-xs text-ink-muted">
              Đã đủ {MAX_TASK_STEPS} bước (tối đa cho một việc).
            </p>
          ) : (
            <form onSubmit={add} className="flex gap-2">
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={200}
                placeholder="Thêm bước…"
                aria-label={`Thêm bước cho: ${taskTitle}`}
                className="h-8 min-w-0 flex-1 rounded-md border border-line bg-surface px-2 text-sm focus:border-brand-400 focus:ring-2 focus:ring-brand-100 focus:outline-none"
              />
              <button
                type="submit"
                className="h-8 shrink-0 cursor-pointer rounded-md bg-brand-600 px-3 text-sm font-medium text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:hover:bg-night-brand-800"
              >
                Thêm
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
