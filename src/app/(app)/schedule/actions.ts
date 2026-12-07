"use server";

import { refresh } from "next/cache";

import { getUserTimezone } from "@/lib/data/events";
import { createClient } from "@/lib/supabase/server";
import { parseTimeToMinutes, toDateKey, zonedTimeToUtc } from "@/lib/utils/date";
import { type FieldErrors, firstFieldErrors } from "@/lib/validation/auth";
import { eventFormSchema, eventIdSchema, eventMoveSchema } from "@/lib/validation/event";

export type EventFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: FieldErrors;
  /** What the user typed, so the form keeps it after an error. */
  values?: Record<string, string>;
};

export type DeleteEventResult = { ok: true } | { ok: false; message: string };
export type MoveEventResult = DeleteEventResult;

const FIELDS = ["title", "date", "startTime", "endTime", "color", "note"] as const;
const NOT_FOUND = "Không tìm thấy lịch này. Có thể lịch đã bị xóa.";

/**
 * Validate the event form and turn it into a database row.
 * Dates/times are read in the user's timezone (which also verifies the user is signed in).
 */
async function readEventForm(formData: FormData) {
  const values: Record<string, string> = {
    ...Object.fromEntries(FIELDS.map((field) => [field, String(formData.get(field) ?? "")])),
    repeat: formData.get("repeat") ? "on" : "",
    // One checkbox per weekday, all named "repeatDays".
    repeatDays: formData.getAll("repeatDays").map(String).join(","),
    repeatUntil: String(formData.get("repeatUntil") ?? ""),
    remindBefore: String(formData.get("remindBefore") ?? ""),
  };

  const parsed = eventFormSchema.safeParse(values);
  if (!parsed.success) {
    const state: EventFormState = {
      status: "error",
      fieldErrors: firstFieldErrors(parsed.error),
      values,
    };
    return { ok: false as const, state };
  }

  const timeZone = await getUserTimezone();
  const { title, date, startTime, endTime, color, note, repeatDays, repeatUntil, remindBefore } =
    parsed.data;
  const row = {
    title,
    note,
    color,
    start_at: zonedTimeToUtc(date, parseTimeToMinutes(startTime), timeZone).toISOString(),
    end_at: zonedTimeToUtc(date, parseTimeToMinutes(endTime), timeZone).toISOString(),
    // null for a one-off event, so turning repeat off clears an existing series.
    repeat_days: repeatDays,
    repeat_until: repeatUntil,
    remind_before_minutes: remindBefore,
  };
  return { ok: true as const, row, values };
}

export async function createEvent(
  _prev: EventFormState,
  formData: FormData,
): Promise<EventFormState> {
  const form = await readEventForm(formData);
  if (!form.ok) return form.state;

  const supabase = await createClient();
  // user_id is filled by the database default auth.uid().
  const { error } = await supabase.from("events").insert(form.row);

  if (error) {
    console.error("createEvent failed:", error.code, error.message);
    return {
      status: "error",
      message: "Không lưu được lịch. Vui lòng thử lại.",
      values: form.values,
    };
  }

  // Re-render the current page so the new event appears in the week view.
  refresh();
  return { status: "success" };
}

/** Bound with the event id on the client: updateEvent.bind(null, id). */
export async function updateEvent(
  id: string,
  _prev: EventFormState,
  formData: FormData,
): Promise<EventFormState> {
  if (!eventIdSchema.safeParse(id).success) {
    return { status: "error", message: NOT_FOUND };
  }

  const form = await readEventForm(formData);
  if (!form.ok) return form.state;

  const supabase = await createClient();
  // RLS only lets users update their own rows; anything else updates nothing.
  const { data, error } = await supabase.from("events").update(form.row).eq("id", id).select("id");

  if (error) {
    console.error("updateEvent failed:", error.code, error.message);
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

export async function deleteEvent(id: string): Promise<DeleteEventResult> {
  if (!eventIdSchema.safeParse(id).success) {
    return { ok: false, message: NOT_FOUND };
  }

  // Verifies the user is signed in before touching the database.
  await getUserTimezone();

  const supabase = await createClient();
  const { data, error } = await supabase.from("events").delete().eq("id", id).select("id");

  if (error) {
    console.error("deleteEvent failed:", error.code, error.message);
    return { ok: false, message: "Không xóa được lịch. Vui lòng thử lại." };
  }
  if (!data || data.length === 0) {
    return { ok: false, message: NOT_FOUND };
  }

  refresh();
  return { ok: true };
}

/**
 * Save a drag on the week grid (Task 14.1): new date and start / end minutes in the user's
 * timezone. A repeating series keeps its first date (and so its weekdays): only its times change,
 * for every occurrence. Events that run past midnight cannot be moved this way.
 */
export async function moveEvent(id: string, input: unknown): Promise<MoveEventResult> {
  if (!eventIdSchema.safeParse(id).success) {
    return { ok: false, message: NOT_FOUND };
  }
  const parsed = eventMoveSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Giờ mới không hợp lệ. Vui lòng thử lại." };
  }

  // Verifies the user is signed in before touching the database.
  const timeZone = await getUserTimezone();
  const supabase = await createClient();

  // RLS only returns the user's own rows.
  const { data: current, error: readError } = await supabase
    .from("events")
    .select("start_at, end_at, repeat_days")
    .eq("id", id)
    .maybeSingle();
  if (readError) {
    console.error("moveEvent read failed:", readError.code, readError.message);
    return { ok: false, message: "Không lưu được thay đổi. Vui lòng thử lại." };
  }
  if (!current) return { ok: false, message: NOT_FOUND };

  const firstDate = toDateKey(new Date(current.start_at), timeZone);
  if (toDateKey(new Date(current.end_at), timeZone) !== firstDate) {
    return {
      ok: false,
      message: "Lịch kéo dài qua nửa đêm không kéo được. Hãy sửa bằng form.",
    };
  }

  const repeating = Array.isArray(current.repeat_days) && current.repeat_days.length > 0;
  const date = repeating ? firstDate : parsed.data.date;
  const row = {
    start_at: zonedTimeToUtc(date, parsed.data.startMinutes, timeZone).toISOString(),
    end_at: zonedTimeToUtc(date, parsed.data.endMinutes, timeZone).toISOString(),
  };

  const { data, error } = await supabase.from("events").update(row).eq("id", id).select("id");
  if (error) {
    console.error("moveEvent failed:", error.code, error.message);
    return { ok: false, message: "Không lưu được thay đổi. Vui lòng thử lại." };
  }
  if (!data || data.length === 0) return { ok: false, message: NOT_FOUND };

  refresh();
  return { ok: true };
}
