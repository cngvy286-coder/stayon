"use client";

import { type PointerEvent, useCallback, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { reminderLabel } from "@/lib/reminders";
import { dueLabel } from "@/lib/tasks/dueLabel";
import { TASK_STATUSES, type Task, type TaskStatus } from "@/types/task";

import { EditTaskModal } from "./EditTaskModal";
import { StartFocusButton } from "./StartFocusButton";
import { TaskSteps } from "./TaskSteps";
import { PRIORITY_STYLES, REPEAT_LABELS, STATUS_LABELS } from "./taskLabels";

type TaskItemProps = {
  task: Task;
  now: Date;
  timeZone: string;
  hasEnabledRules: boolean;
  onStatusChange: (status: TaskStatus) => void;
  /** Start dragging this card to another column (Task 10.4); no handle when left out. */
  onDragStart?: (event: PointerEvent<HTMLElement>) => void;
  /** This card is being dragged: it fades while a copy follows the pointer. */
  dragging?: boolean;
};

/**
 * One task row:
 * - round checkbox to mark done / not done
 * - title (opens the edit modal), priority badge, deadline (red when overdue), note
 * - status select to move it to any group
 * - "▶ Tập trung" (not for done tasks) to open a focus session
 * - the checklist ("2/5 bước"), when the board loaded the steps
 * - a ⠿ handle to drag it to another column (mouse / touch; keyboard users have the select)
 */
export function TaskItem({
  task,
  now,
  timeZone,
  hasEnabledRules,
  onStatusChange,
  onDragStart,
  dragging = false,
}: TaskItemProps) {
  const [editing, setEditing] = useState(false);
  const closeEditor = useCallback(() => setEditing(false), []);
  const priority = PRIORITY_STYLES[task.priority];
  const due = task.due_at ? dueLabel(task.due_at, task.status, now, timeZone) : null;
  const done = task.status === "done";
  const reminder = reminderLabel(task.remind_before_minutes);

  return (
    <li
      className={`flex gap-3 rounded-xl border border-line bg-surface px-3 py-3 transition-opacity sm:px-4 ${
        dragging ? "border-dashed opacity-40" : ""
      }`}
    >
      {onDragStart && (
        // Pointer-only shortcut for the status select below, hidden from screen readers.
        <span
          aria-hidden="true"
          title={`Kéo để chuyển cột: ${task.title}`}
          onPointerDown={onDragStart}
          className="-my-1 -mr-1.5 -ml-1.5 flex w-6 shrink-0 cursor-grab touch-none items-start justify-center pt-1 text-ink-muted/60 select-none hover:text-brand-700 active:cursor-grabbing sm:-ml-2"
        >
          <Icon name="grip" className="size-5" strokeWidth={3} />
        </span>
      )}
      <label className="relative mt-0.5 grid size-5 shrink-0 cursor-pointer place-items-center">
        <input
          type="checkbox"
          checked={done}
          onChange={() => onStatusChange(done ? "todo" : "done")}
          aria-label={`Hoàn thành: ${task.title}`}
          className="peer size-5 cursor-pointer appearance-none rounded-full border-2 border-ink-muted/40 transition-colors checked:border-teal-600 checked:bg-teal-600 hover:border-teal-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
        />
        <Icon
          name="tick"
          className="pointer-events-none absolute size-3.5 text-white opacity-0 peer-checked:opacity-100"
        />
      </label>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label={`Sửa việc: ${task.title}`}
            className={`min-w-0 cursor-pointer text-left font-medium break-words hover:text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${done ? "text-ink-muted line-through" : ""}`}
          >
            {task.title}
          </button>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${priority.badge}`}
          >
            {priority.label}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
          <select
            value={task.status}
            onChange={(event) => onStatusChange(event.target.value as TaskStatus)}
            aria-label={`Trạng thái: ${task.title}`}
            className="h-7 cursor-pointer rounded-md border border-line bg-surface px-1.5 text-xs font-medium text-ink-muted focus:border-brand-400 focus:ring-2 focus:ring-brand-100 focus:outline-none"
          >
            {TASK_STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
          {due && (
            <span
              className={`tabular-nums ${due.overdue ? "font-semibold text-rose-700" : "text-ink-muted"}`}
            >
              {due.overdue && "Quá hạn · "}
              {due.text}
            </span>
          )}
          {task.repeat && (
            <span
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-700"
              title="Việc lặp lại: tick xong thì tự tạo lần sau"
            >
              <Icon name="repeat" className="size-3.5" />
              <span className="sr-only">Lặp lại </span>
              {REPEAT_LABELS[task.repeat].short}
            </span>
          )}
          {reminder && (
            <span className="inline-flex items-center gap-1 text-ink-muted" title={reminder}>
              <Icon name="bell" className="size-3.5" />
              <span className="sr-only">{reminder}</span>
            </span>
          )}
          {task.note && <span className="min-w-0 truncate text-ink-muted">{task.note}</span>}
          {!done && (
            <span className="ml-auto">
              <StartFocusButton
                taskId={task.id}
                taskTitle={task.title}
                hasEnabledRules={hasEnabledRules}
              />
            </span>
          )}
        </div>

        {task.steps && <TaskSteps taskId={task.id} taskTitle={task.title} steps={task.steps} />}
      </div>

      <EditTaskModal task={task} timeZone={timeZone} open={editing} onClose={closeEditor} />
    </li>
  );
}
