import { addDays, toDateKey } from "@/lib/utils/date";
import type { Task, TaskPriority } from "@/types/task";

/** Deadline filters on the task board (Task 10.3). */
export const DUE_FILTERS = ["overdue", "today", "week", "none"] as const;
export type DueFilter = (typeof DUE_FILTERS)[number];

export type TaskFilters = {
  /** Free text matched against title and note. */
  query: string;
  /** "" = every priority. */
  priority: TaskPriority | "";
  /** "" = every deadline. */
  due: DueFilter | "";
};

export const EMPTY_FILTERS: TaskFilters = { query: "", priority: "", due: "" };

/** "7 ngày tới" = today and the 6 days after it. */
const WEEK_DAYS = 7;

/** Lower case without Vietnamese accents, so "di cho" matches "Đi chợ". */
export function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

/** The words of a search box, normalized; empty when there is nothing to search for. */
function searchWords(query: string): string[] {
  return normalizeText(query).split(/\s+/).filter(Boolean);
}

/** Whether any filter is set (blank spaces in the search box don't count). */
export function isFiltering(filters: TaskFilters): boolean {
  return searchWords(filters.query).length > 0 || filters.priority !== "" || filters.due !== "";
}

/**
 * Keep the tasks that match every filter, in the same order. Search: each word must appear in the
 * title or note. Deadlines use calendar days in `timeZone`; "overdue" only counts open tasks.
 */
export function filterTasks(
  tasks: Task[],
  filters: TaskFilters,
  now: Date,
  timeZone: string,
): Task[] {
  const words = searchWords(filters.query);
  const todayKey = toDateKey(now, timeZone);
  const lastWeekKey = addDays(todayKey, WEEK_DAYS - 1);

  const matchesDue = (task: Task): boolean => {
    switch (filters.due) {
      case "":
        return true;
      case "none":
        return task.due_at === null;
      case "overdue":
        return (
          task.status !== "done" &&
          task.due_at !== null &&
          new Date(task.due_at).getTime() < now.getTime()
        );
      case "today":
      case "week": {
        if (task.due_at === null) return false;
        const key = toDateKey(new Date(task.due_at), timeZone);
        return filters.due === "today" ? key === todayKey : key >= todayKey && key <= lastWeekKey;
      }
    }
  };

  return tasks.filter((task) => {
    if (filters.priority !== "" && task.priority !== filters.priority) return false;
    if (!matchesDue(task)) return false;
    if (words.length === 0) return true;
    const text = normalizeText(`${task.title} ${task.note ?? ""}`);
    return words.every((word) => text.includes(word));
  });
}
