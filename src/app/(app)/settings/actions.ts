"use server";

import { refresh } from "next/cache";

import { requireUser } from "@/lib/data/events";
import { type FieldErrors, firstFieldErrors } from "@/lib/validation/auth";
import { profileSchema } from "@/lib/validation/profile";

export type ProfileFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: FieldErrors;
  /** What the user submitted, so the form keeps it after an error. */
  values?: { displayName: string; timezone: string };
};

/** Save the display name and timezone (Cài đặt → Thông tin cá nhân). */
export async function updateProfile(
  _prev: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const values = {
    displayName: String(formData.get("displayName") ?? ""),
    timezone: String(formData.get("timezone") ?? ""),
  };
  const parsed = profileSchema.safeParse(values);
  if (!parsed.success) {
    return { status: "error", fieldErrors: firstFieldErrors(parsed.error), values };
  }

  const { supabase, userId } = await requireUser();
  // RLS and the column grants only allow changing these columns of the user's own row.
  const { data, error } = await supabase
    .from("profiles")
    .update({ display_name: parsed.data.displayName, timezone: parsed.data.timezone })
    .eq("id", userId)
    .select("id");

  if (error || !data || data.length === 0) {
    console.error("updateProfile failed:", error?.code, error?.message);
    return {
      status: "error",
      message: "Không lưu được thay đổi. Vui lòng thử lại.",
      values,
    };
  }

  // Greeting, timetable, tasks and reminders read the profile on the server.
  refresh();
  return { status: "success", values: parsed.data };
}
