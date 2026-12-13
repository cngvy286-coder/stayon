"use server";

import { refresh } from "next/cache";

import { getUserTimezone } from "@/lib/data/events";
import { createClient } from "@/lib/supabase/server";
import { parseTimeToMinutes, zonedTimeToUtc } from "@/lib/utils/date";
import { type FieldErrors, firstFieldErrors } from "@/lib/validation/auth";
import { reminderFormSchema, reminderIdSchema } from "@/lib/validation/reminder";

export type ReminderFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: FieldErrors;
  /** What the user typed, so the form keeps it after an error. */
  values?: Record<string, string>;
};

export type DeleteReminderResult = { ok: true } | { ok: false; message: string };

const FIELDS = ["title", "date", "time", "repeat", "note"] as const;
const NOT_FOUND = "Không tìm thấy nhắc nhở này. Có thể nó đã bị xóa.";
/** A one-off reminder set a little in the past (slow typing) still counts. */
const PAST_TOLERANCE_MS = 60 * 1000;

/**
 * Validate the reminder form and turn it into a database row. The date and time are read in
 * the user's timezone (which also verifies the user is signed in).
 */
async function readReminderForm(formData: FormData, now: Date) {
  const values = Object.fromEntries(
    FIELDS.map((field) => [field, String(formData.get(field) ?? "")]),
  ) as Record<(typeof FIELDS)[number], string>;

  const parsed = reminderFormSchema.safeParse(values);
  if (!parsed.success) {
    const state: ReminderFormState = {
      status: "error",
      fieldErrors: firstFieldErrors(parsed.error),
      values,
    };
    return { ok: false as const, state };
  }

  const timeZone = await getUserTimezone();
  const { title, date, time, repeat, note } = parsed.data;
  const remindAt = zonedTimeToUtc(date, parseTimeToMinutes(time), timeZone);

  if (!repeat && remindAt.getTime() < now.getTime() - PAST_TOLERANCE_MS) {
    const state: ReminderFormState = {
      status: "error",
      fieldErrors: { time: "Thời gian này đã qua. Chọn một lúc sau bây giờ." },
      values,
    };
    return { ok: false as const, state };
  }

  const row = { title, note, repeat, remind_at: remindAt.toISOString() };
  return { ok: true as const, row, values };
}

export async function createReminder(
  _prev: ReminderFormState,
  formData: FormData,
): Promise<ReminderFormState> {
  const form = await readReminderForm(formData, new Date());
  if (!form.ok) return form.state;

  const supabase = await createClient();
  // user_id is filled by the database default auth.uid().
  const { error } = await supabase.from("reminders").insert(form.row);

  if (error) {
    console.error("createReminder failed:", error.code, error.message);
    return {
      status: "error",
      message: "Không lưu được nhắc nhở. Vui lòng thử lại.",
      values: form.values,
    };
  }

  refresh();
  return { status: "success" };
}

/** Bound with the reminder id on the client: updateReminder.bind(null, id). */
export async function updateReminder(
  id: string,
  _prev: ReminderFormState,
  formData: FormData,
): Promise<ReminderFormState> {
  if (!reminderIdSchema.safeParse(id).success) {
    return { status: "error", message: NOT_FOUND };
  }

  const form = await readReminderForm(formData, new Date());
  if (!form.ok) return form.state;

  const supabase = await createClient();
  // RLS only lets users update their own rows; anything else updates nothing.
  const { data, error } = await supabase
    .from("reminders")
    .update(form.row)
    .eq("id", id)
    .select("id");

  if (error) {
    console.error("updateReminder failed:", error.code, error.message);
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

export async function deleteReminder(id: string): Promise<DeleteReminderResult> {
  if (!reminderIdSchema.safeParse(id).success) {
    return { ok: false, message: NOT_FOUND };
  }

  // Verifies the user is signed in before touching the database.
  await getUserTimezone();

  const supabase = await createClient();
  const { data, error } = await supabase.from("reminders").delete().eq("id", id).select("id");

  if (error) {
    console.error("deleteReminder failed:", error.code, error.message);
    return { ok: false, message: "Không xóa được nhắc nhở. Vui lòng thử lại." };
  }
  if (!data || data.length === 0) {
    return { ok: false, message: NOT_FOUND };
  }

  refresh();
  return { ok: true };
}
