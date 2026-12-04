"use server";

import { refresh } from "next/cache";

import { getUserTimezone } from "@/lib/data/events";
import { createClient } from "@/lib/supabase/server";
import { parseTimeToMinutes, zonedTimeToUtc } from "@/lib/utils/date";
import { type FieldErrors, firstFieldErrors } from "@/lib/validation/auth";
import { focusSessionSchema } from "@/lib/validation/focusSession";
import { taskFormSchema, taskIdSchema, taskStatusSchema } from "@/lib/validation/task";
import { MAX_TASK_STEPS, addTaskStepSchema, taskStepIdSchema } from "@/lib/validation/taskStep";
import type { TaskStatus } from "@/types/task";

export type TaskFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: FieldErrors;
  /** What the user typed, so the form keeps it after an error. */
  values?: Record<string, string>;
};

export type TaskActionResult = { ok: true } | { ok: false; message: string };

const FIELDS = [
  "title",
  "note",
  "dueDate",
  "dueTime",
  "priority",
  "remindBefore",
  "repeat",
] as const;
const NOT_FOUND = "Không tìm thấy việc này. Có thể việc đã bị xóa.";
const FOCUS_SAVE_ERROR = "Chưa lưu được phiên tập trung này vào Thống kê.";

/**
 * Validate the task form and turn it into a database row.
 * The deadline is read in the user's timezone (which also verifies the user is signed in).
 */
async function readTaskForm(formData: FormData) {
  const values = Object.fromEntries(
    FIELDS.map((field) => [field, String(formData.get(field) ?? "")]),
  );

  const parsed = taskFormSchema.safeParse(values);
  if (!parsed.success) {
    const state: TaskFormState = {
      status: "error",
      fieldErrors: firstFieldErrors(parsed.error),
      values,
    };
    return { ok: false as const, state };
  }

  const timeZone = await getUserTimezone();
  const { title, note, priority, due, remindBefore, repeat } = parsed.data;
  const row = {
    title,
    note,
    priority,
    remind_before_minutes: remindBefore,
    repeat,
    due_at: due
      ? zonedTimeToUtc(due.date, parseTimeToMinutes(due.time), timeZone).toISOString()
      : null,
  };
  return { ok: true as const, row, values };
}

export async function createTask(_prev: TaskFormState, formData: FormData): Promise<TaskFormState> {
  const form = await readTaskForm(formData);
  if (!form.ok) return form.state;

  const supabase = await createClient();
  // user_id, status ('todo') and timestamps come from database defaults.
  const { error } = await supabase.from("tasks").insert(form.row);

  if (error) {
    console.error("createTask failed:", error.code, error.message);
    return {
      status: "error",
      message: "Không lưu được việc. Vui lòng thử lại.",
      values: form.values,
    };
  }

  // Re-render /tasks so the new task appears.
  refresh();
  return { status: "success" };
}

/** Bound with the task id on the client: updateTask.bind(null, id). */
export async function updateTask(
  id: string,
  _prev: TaskFormState,
  formData: FormData,
): Promise<TaskFormState> {
  if (!taskIdSchema.safeParse(id).success) {
    return { status: "error", message: NOT_FOUND };
  }

  const form = await readTaskForm(formData);
  if (!form.ok) return form.state;

  const supabase = await createClient();
  // RLS only lets users update their own rows; anything else updates nothing.
  const { data, error } = await supabase.from("tasks").update(form.row).eq("id", id).select("id");

  if (error) {
    console.error("updateTask failed:", error.code, error.message);
    return {
      status: "error",
      message: "Không lưu được thay đổi. Vui lòng thử lại.",
      values: form.values,
    };
  }
  if (!data || data.length === 0) {
    return { status: "error", message: NOT_FOUND, values: form.values };
  }

  refresh();
  return { status: "success" };
}

/** Move a task to another status. completed_at is maintained by a database trigger. */
export async function setTaskStatus(id: string, status: TaskStatus): Promise<TaskActionResult> {
  if (!taskIdSchema.safeParse(id).success || !taskStatusSchema.safeParse(status).success) {
    return { ok: false, message: NOT_FOUND };
  }

  // Verifies the user is signed in before touching the database.
  await getUserTimezone();

  const supabase = await createClient();
  const { data, error } = await supabase.from("tasks").update({ status }).eq("id", id).select("id");

  if (error) {
    console.error("setTaskStatus failed:", error.code, error.message);
    return { ok: false, message: "Không đổi được trạng thái. Vui lòng thử lại." };
  }
  if (!data || data.length === 0) {
    return { ok: false, message: NOT_FOUND };
  }

  refresh();
  return { ok: true };
}

export async function deleteTask(id: string): Promise<TaskActionResult> {
  if (!taskIdSchema.safeParse(id).success) {
    return { ok: false, message: NOT_FOUND };
  }

  // Verifies the user is signed in before touching the database.
  await getUserTimezone();

  const supabase = await createClient();
  const { data, error } = await supabase.from("tasks").delete().eq("id", id).select("id");

  if (error) {
    console.error("deleteTask failed:", error.code, error.message);
    return { ok: false, message: "Không xóa được việc. Vui lòng thử lại." };
  }
  if (!data || data.length === 0) {
    return { ok: false, message: NOT_FOUND };
  }

  refresh();
  return { ok: true };
}

/**
 * Record a finished Pomodoro focus phase for the statistics (Task 9.2).
 * The database sets the user and the end time; RLS only accepts the user's own task.
 */
export async function recordFocusSession(
  taskId: string,
  minutes: number,
): Promise<TaskActionResult> {
  const parsed = focusSessionSchema.safeParse({ taskId, minutes });
  if (!parsed.success) {
    return { ok: false, message: FOCUS_SAVE_ERROR };
  }

  // Verifies the user is signed in before touching the database.
  await getUserTimezone();

  const supabase = await createClient();
  const { error } = await supabase
    .from("focus_sessions")
    .insert({ task_id: parsed.data.taskId, minutes: parsed.data.minutes });

  if (error) {
    console.error("recordFocusSession failed:", error.code, error.message);
    return { ok: false, message: FOCUS_SAVE_ERROR };
  }
  return { ok: true };
}

const STEP_NOT_FOUND = "Không tìm thấy bước này. Có thể bước đã bị xóa.";
const STEP_LIMIT = `Mỗi việc có tối đa ${MAX_TASK_STEPS} bước.`;

/**
 * Add a checklist step at the end of one of the user's tasks (Task 10.1). The database numbers
 * the step and refuses more than 20; RLS only accepts the user's own task.
 */
export async function addTaskStep(taskId: string, title: string): Promise<TaskActionResult> {
  const parsed = addTaskStepSchema.safeParse({ taskId, title });
  if (!parsed.success) {
    const titleIssue = parsed.error.issues.find((issue) => issue.path[0] === "title");
    return { ok: false, message: titleIssue?.message ?? NOT_FOUND };
  }

  // Verifies the user is signed in before touching the database.
  await getUserTimezone();

  const supabase = await createClient();
  const { error } = await supabase
    .from("task_steps")
    .insert({ task_id: parsed.data.taskId, title: parsed.data.title });

  if (error) {
    if (error.message.includes("task_steps_limit")) return { ok: false, message: STEP_LIMIT };
    // RLS refuses a task that isn't the user's (or no longer exists).
    if (error.code === "42501" || error.code === "23503") return { ok: false, message: NOT_FOUND };
    console.error("addTaskStep failed:", error.code, error.message);
    return { ok: false, message: "Không thêm được bước. Vui lòng thử lại." };
  }

  refresh();
  return { ok: true };
}

/** Tick or untick a step. Only the "done" column can be changed. */
export async function toggleTaskStep(stepId: string, done: boolean): Promise<TaskActionResult> {
  if (!taskStepIdSchema.safeParse(stepId).success || typeof done !== "boolean") {
    return { ok: false, message: STEP_NOT_FOUND };
  }

  await getUserTimezone();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("task_steps")
    .update({ done })
    .eq("id", stepId)
    .select("id");

  if (error) {
    console.error("toggleTaskStep failed:", error.code, error.message);
    return { ok: false, message: "Không lưu được bước. Vui lòng thử lại." };
  }
  if (!data || data.length === 0) return { ok: false, message: STEP_NOT_FOUND };

  refresh();
  return { ok: true };
}

export async function deleteTaskStep(stepId: string): Promise<TaskActionResult> {
  if (!taskStepIdSchema.safeParse(stepId).success) {
    return { ok: false, message: STEP_NOT_FOUND };
  }

  await getUserTimezone();

  const supabase = await createClient();
  const { data, error } = await supabase.from("task_steps").delete().eq("id", stepId).select("id");

  if (error) {
    console.error("deleteTaskStep failed:", error.code, error.message);
    return { ok: false, message: "Không xóa được bước. Vui lòng thử lại." };
  }
  if (!data || data.length === 0) return { ok: false, message: STEP_NOT_FOUND };

  refresh();
  return { ok: true };
}
