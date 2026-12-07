"use client";

import { useOptimistic, useState, useTransition } from "react";

import { setTaskStatus } from "@/app/(app)/tasks/actions";
import { Alert } from "@/components/ui/Alert";
import { DROP_ATTRIBUTE, useTaskDrag } from "@/hooks/useTaskDrag";
import { EMPTY_FILTERS, filterTasks, isFiltering } from "@/lib/tasks/filterTasks";
import { groupTasks } from "@/lib/tasks/sortTasks";
import { TASK_STATUSES, type Task, type TaskStatus } from "@/types/task";

import { TaskFilters } from "./TaskFilters";
import { TaskItem } from "./TaskItem";
import { STATUS_LABELS } from "./taskLabels";

const GROUP_HINTS: Record<TaskStatus, string> = {
  todo: "Chưa có việc cần làm.",
  doing: "Chưa có việc đang làm.",
  done: "Chưa có việc xong trong 7 ngày qua.",
};

type TaskBoardProps = {
  tasks: Task[];
  /** Server time (ISO) used for deadline labels, so server and client render the same text. */
  nowIso: string;
  timeZone: string;
  /** Whether the user has a block rule switched on (focus sessions remind them otherwise). */
  hasEnabledRules?: boolean;
};

/**
 * The three status columns. A status change moves the task immediately (optimistic update)
 * while the Server Action saves it; on failure the task goes back and an error is shown.
 * The search box and filters above (Task 10.3) narrow every column to the matching tasks.
 * A card can also be dragged by its handle into another column (Task 10.4).
 */
export function TaskBoard({ tasks, nowIso, timeZone, hasEnabledRules = true }: TaskBoardProps) {
  const now = new Date(nowIso);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [, startTransition] = useTransition();
  const [optimisticTasks, moveTask] = useOptimistic(
    tasks,
    (current, change: { id: string; status: TaskStatus }) =>
      current.map((task) =>
        task.id === change.id
          ? {
              ...task,
              status: change.status,
              // Only for ordering until the server answers; the database sets the real value.
              completed_at: change.status === "done" ? (task.completed_at ?? nowIso) : null,
            }
          : task,
      ),
  );

  const changeStatus = (id: string, status: TaskStatus) => {
    setError(null);
    startTransition(async () => {
      moveTask({ id, status });
      const result = await setTaskStatus(id, status);
      if (!result.ok) setError(result.message);
    });
  };

  const [announcement, setAnnouncement] = useState("");
  const { drag, start: startDrag } = useTaskDrag((id, status) => {
    const task = optimisticTasks.find((item) => item.id === id);
    if (task) setAnnouncement(`Đã chuyển “${task.title}” sang ${STATUS_LABELS[status]}.`);
    changeStatus(id, status);
  });

  const filtering = isFiltering(filters);
  const shown = filtering ? filterTasks(optimisticTasks, filters, now, timeZone) : optimisticTasks;
  const groups = groupTasks(shown);

  return (
    <div className="flex flex-col gap-4">
      <TaskFilters filters={filters} onChange={setFilters} />
      {filtering && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
          <p aria-live="polite">
            {shown.length === 0
              ? "Không có việc nào khớp."
              : `Đang hiện ${shown.length} / ${optimisticTasks.length} việc`}
          </p>
          <button
            type="button"
            onClick={() => setFilters(EMPTY_FILTERS)}
            className="cursor-pointer rounded-md font-medium text-brand-700 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
          >
            Xóa bộ lọc
          </button>
        </div>
      )}
      {error && <Alert tone="error">{error}</Alert>}
      <div className="grid gap-6 lg:grid-cols-3">
        {TASK_STATUSES.map((status) => (
          <section
            key={status}
            aria-labelledby={`tasks-${status}`}
            {...{ [DROP_ATTRIBUTE]: status }}
            className={`-m-2 flex flex-col gap-3 rounded-2xl p-2 transition-colors ${
              drag && drag.from !== status
                ? drag.over === status
                  ? "bg-brand-50 ring-2 ring-brand-400"
                  : "ring-1 ring-line ring-inset"
                : ""
            }`}
          >
            <h2 id={`tasks-${status}`} className="flex items-center gap-2 font-semibold">
              {STATUS_LABELS[status]}
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700 tabular-nums">
                {groups[status].length}
              </span>
            </h2>
            {groups[status].length === 0 ? (
              <p className="text-sm text-ink-muted">
                {filtering ? "Không có việc khớp." : GROUP_HINTS[status]}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {groups[status].map((task) => (
                  <TaskItem
                    key={task.id}
                    task={task}
                    now={now}
                    timeZone={timeZone}
                    hasEnabledRules={hasEnabledRules}
                    onStatusChange={(next) => changeStatus(task.id, next)}
                    onDragStart={(event) => startDrag(event, task)}
                    dragging={drag?.id === task.id}
                  />
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {drag && (
        // The card following the pointer; decorative (the move is announced above).
        <div
          aria-hidden="true"
          className="pointer-events-none fixed top-0 left-0 z-50 cursor-grabbing rounded-xl border border-brand-300 bg-surface px-4 py-3 font-medium shadow-2xl shadow-brand-900/20"
          style={{
            width: drag.width,
            transform: `translate(${drag.x - drag.offsetX}px, ${drag.y - drag.offsetY}px) rotate(1.5deg)`,
          }}
        >
          <span className="line-clamp-2 break-words">{drag.title}</span>
        </div>
      )}
    </div>
  );
}
