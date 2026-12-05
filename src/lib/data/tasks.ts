import type { StatsTask } from "@/lib/stats/taskStats";
import { taskIdSchema } from "@/lib/validation/task";
import type { Task } from "@/types/task";

import { requireUser } from "./events";

export const TASK_COLUMNS =
  "id, title, note, due_at, status, priority, completed_at, created_at, remind_before_minutes, repeat";
const DONE_VISIBLE_DAYS = 7;

const STEP_COLUMNS = "steps:task_steps(id, title, done, position)";

/**
 * The user's open tasks plus tasks completed in the last 7 days (older done tasks are hidden
 * so the list stays short). With `withSteps`, each task also carries its checklist steps in
 * order (Task 10.1), still in one request. Server-only; RLS limits rows to the signed-in user.
 */
export async function getTasks(
  now: Date,
  { withSteps = false }: { withSteps?: boolean } = {},
): Promise<Task[]> {
  const { supabase } = await requireUser();
  const doneSince = new Date(now.getTime() - DONE_VISIBLE_DAYS * 24 * 60 * 60 * 1000);

  // Typed as string: the column list is chosen at run time.
  const columns: string = withSteps ? `${TASK_COLUMNS}, ${STEP_COLUMNS}` : TASK_COLUMNS;
  let query = supabase
    .from("tasks")
    .select(columns)
    .or(`status.neq.done,completed_at.gte.${doneSince.toISOString()}`);
  if (withSteps) query = query.order("position", { referencedTable: "task_steps" });

  const { data, error } = await query;

  if (error) {
    throw new Error(`Could not load tasks: ${error.message}`);
  }
  return (data ?? []) as unknown as Task[];
}

/**
 * What the Thống kê page needs (Task 9.1): tasks completed since `since`, plus open tasks that
 * are already overdue at `now`. Only the four columns the statistics use. RLS keeps it to the user.
 */
export async function getTaskStats(since: Date, now: Date): Promise<StatsTask[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("tasks")
    .select("status, priority, due_at, completed_at")
    .or(
      `completed_at.gte.${since.toISOString()},and(status.neq.done,due_at.lt.${now.toISOString()})`,
    );

  if (error) {
    throw new Error(`Could not load task statistics: ${error.message}`);
  }
  return (data ?? []) as StatsTask[];
}

/** One of the user's tasks, or null if it doesn't exist or belongs to someone else (RLS). */
export async function getTask(id: string): Promise<Task | null> {
  if (!taskIdSchema.safeParse(id).success) return null;
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("tasks")
    .select(TASK_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Could not load task: ${error.message}`);
  }
  return (data as Task | null) ?? null;
}

/** Open tasks that have a deadline, for the .ics export (Task 12.1). RLS keeps it to the user. */
export async function getOpenTasksWithDeadline(): Promise<Task[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("tasks")
    .select(TASK_COLUMNS)
    .neq("status", "done")
    .not("due_at", "is", null)
    .order("due_at");

  if (error) {
    throw new Error(`Could not load tasks for export: ${error.message}`);
  }
  return (data ?? []) as Task[];
}
