"use client";

import { DUE_FILTERS, type DueFilter, type TaskFilters as Filters } from "@/lib/tasks/filterTasks";
import { TASK_PRIORITIES, type TaskPriority } from "@/types/task";

import { PRIORITY_STYLES } from "./taskLabels";

const DUE_LABELS: Record<DueFilter, string> = {
  overdue: "Quá hạn",
  today: "Hôm nay",
  week: "7 ngày tới",
  none: "Không có hạn chót",
};

const FIELD =
  "h-10 rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100";

type TaskFiltersProps = {
  filters: Filters;
  onChange: (filters: Filters) => void;
};

/** Search box and the priority / deadline selects above the task board (Task 10.3). */
export function TaskFilters({ filters, onChange }: TaskFiltersProps) {
  return (
    <div role="search" className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <label htmlFor="task-search" className="text-xs font-medium text-ink-muted">
          Tìm việc
        </label>
        <input
          id="task-search"
          type="search"
          value={filters.query}
          onChange={(event) => onChange({ ...filters, query: event.target.value })}
          placeholder="Tìm theo tên hoặc ghi chú…"
          maxLength={100}
          className={`${FIELD} w-full`}
        />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <div className="flex min-w-0 flex-col gap-1">
          <label htmlFor="task-filter-priority" className="text-xs font-medium text-ink-muted">
            Ưu tiên
          </label>
          <select
            id="task-filter-priority"
            value={filters.priority}
            onChange={(event) =>
              onChange({ ...filters, priority: event.target.value as TaskPriority | "" })
            }
            className={`${FIELD} cursor-pointer`}
          >
            <option value="">Tất cả</option>
            {TASK_PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {PRIORITY_STYLES[priority].label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <label htmlFor="task-filter-due" className="text-xs font-medium text-ink-muted">
            Hạn chót
          </label>
          <select
            id="task-filter-due"
            value={filters.due}
            onChange={(event) =>
              onChange({ ...filters, due: event.target.value as DueFilter | "" })
            }
            className={`${FIELD} cursor-pointer`}
          >
            <option value="">Tất cả</option>
            {DUE_FILTERS.map((due) => (
              <option key={due} value={due}>
                {DUE_LABELS[due]}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
