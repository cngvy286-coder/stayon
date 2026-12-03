"use server";

import { refresh } from "next/cache";

import { authErrorMessage } from "@/lib/auth/errors";
import { requireUser } from "@/lib/data/events";
import { verifyPassword } from "@/lib/supabase/verifyPassword";
import { changePasswordSchema, type FieldErrors, firstFieldErrors } from "@/lib/validation/auth";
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

export type PasswordFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: FieldErrors;
};

/**
 * Change the password of the signed-in user (Cài đặt → Đổi mật khẩu).
 * The current password is checked first, so someone using an already signed-in
 * device can't take over the account. Passwords are never sent back or logged.
 */
export async function changePassword(
  _prev: PasswordFormState,
  formData: FormData,
): Promise<PasswordFormState> {
  const parsed = changePasswordSchema.safeParse({
    currentPassword: String(formData.get("currentPassword") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });
  if (!parsed.success) {
    return { status: "error", fieldErrors: firstFieldErrors(parsed.error) };
  }

  const { supabase } = await requireUser();
  const { data: claims } = await supabase.auth.getClaims();
  const email = claims?.claims?.email;
  if (typeof email !== "string" || !email) {
    return { status: "error", message: authErrorMessage(undefined) };
  }

  const check = await verifyPassword(email, parsed.data.currentPassword);
  if (!check.ok) {
    if (check.code === "invalid_credentials") {
      return {
        status: "error",
        fieldErrors: { currentPassword: "Mật khẩu hiện tại không đúng." },
      };
    }
    return { status: "error", message: authErrorMessage(check.code) };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    console.error("changePassword failed:", error.code);
    return { status: "error", message: authErrorMessage(error.code) };
  }

  return { status: "success" };
}
