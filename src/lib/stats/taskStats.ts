import { addDays, toDateKey } from "@/lib/utils/date";
import type { Task, TaskPriority } from "@/types/task";

import {
  type DayBar,
  type PerDay,
  type WeekBar,
  addToDay,
  lastSevenDays,
  lastWeeks,
  statsStartKey,
  weekTotals,
} from "./buckets";

export { STATS_WEEKS, statsStartKey } from "./buckets";
export type { DayBar, WeekBar } from "./buckets";

/** The task columns the statistics need. */
export type StatsTask = Pick<Task, "status" | "priority" | "due_at" | "completed_at">;

/** Window for the on-time rate and the priority split. */
export const STATS_RECENT_DAYS = 30;

export type TaskStats = {
  todayKey: string;
  /** Tasks completed this week (Mon–Sun) and in the week before. */
  thisWeek: number;
  lastWeek: number;
  /** Done tasks with a deadline in the last 30 days; percent is null when there are none. */
  onTime: { onTime: number; total: number; percent: number | null };
  /** Consecutive days up to today (or yesterday) with at least one completed task. */
  streak: number;
  /** True when the streak reaches back to the start of the loaded data (it may be longer). */
  streakCapped: boolean;
  /** Open tasks whose deadline has passed. */
  overdue: number;
  /** Completed per day, the last 7 days, oldest first. */
  days: DayBar[];
  /** Completed per week, the last 8 weeks, oldest first. */
  weeks: WeekBar[];
  /** Completed in the last 30 days, by priority. */
  priority: Record<TaskPriority, number>;
  /** Completed tasks in the whole 8-week window (0 = nothing to chart yet). */
  totalDone: number;
};

/** Turn the user's tasks into the numbers and charts of the Thống kê page. */
export function buildTaskStats(tasks: StatsTask[], now: Date, timeZone: string): TaskStats {
  const todayKey = toDateKey(now, timeZone);
  const windowStart = statsStartKey(todayKey);
  const recentStart = addDays(todayKey, -(STATS_RECENT_DAYS - 1));

  const perDay: PerDay = new Map();
  const priority: Record<TaskPriority, number> = { high: 0, medium: 0, low: 0 };
  let onTime = 0;
  let withDeadline = 0;
  let overdue = 0;
  let totalDone = 0;

  for (const task of tasks) {
    if (task.status !== "done") {
      if (task.due_at && new Date(task.due_at).getTime() < now.getTime()) overdue += 1;
      continue;
    }
    if (!task.completed_at) continue;

    const completed = new Date(task.completed_at);
    const key = toDateKey(completed, timeZone);
    if (key < windowStart || key > todayKey) continue;

    totalDone += 1;
    addToDay(perDay, key, 1);

    if (key >= recentStart) {
      priority[task.priority] += 1;
      if (task.due_at) {
        withDeadline += 1;
        if (completed.getTime() <= new Date(task.due_at).getTime()) onTime += 1;
      }
    }
  }

  const days = lastSevenDays(perDay, todayKey);
  const weeks = lastWeeks(perDay, todayKey);

  // A streak still counts when today has nothing done yet but yesterday does.
  let cursor = perDay.has(todayKey) ? todayKey : addDays(todayKey, -1);
  let streak = 0;
  while (perDay.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return {
    todayKey,
    ...weekTotals(perDay, todayKey),
    onTime: {
      onTime,
      total: withDeadline,
      percent: withDeadline === 0 ? null : Math.round((onTime / withDeadline) * 100),
    },
    streak,
    streakCapped: streak > 0 && addDays(cursor, 1) === windowStart,
    overdue,
    days,
    weeks,
    priority,
    totalDone,
  };
}
