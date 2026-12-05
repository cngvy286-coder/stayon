"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";

import { authErrorMessage } from "@/lib/auth/errors";
import { feedUrl, generateFeedToken, hashFeedToken } from "@/lib/calendar/feed";
import { requireUser } from "@/lib/data/events";
import { verifyPassword } from "@/lib/supabase/verifyPassword";
import { changePasswordSchema, type FieldErrors, firstFieldErrors } from "@/lib/validation/auth";
import { profileSchema } from "@/lib/validation/profile";
import { pushEndpointSchema, pushSubscriptionSchema } from "@/lib/validation/push";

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

export type PushActionResult = { ok: true } | { ok: false; message: string };

const PUSH_SAVE_ERROR = "Không lưu được thiết bị này. Vui lòng thử lại.";

/**
 * Remember this device for push reminders (Cài đặt → Thông báo, Task 4.3).
 * `subscription` is PushSubscription.toJSON() from the browser.
 */
export async function savePushSubscription(subscription: unknown): Promise<PushActionResult> {
  const parsed = pushSubscriptionSchema.safeParse(subscription);
  if (!parsed.success) return { ok: false, message: PUSH_SAVE_ERROR };

  const { supabase } = await requireUser();
  const userAgent = (await headers()).get("user-agent")?.slice(0, 500) ?? null;
  // The database function moves the device to this account if another one used it before.
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: parsed.data.endpoint,
    p_p256dh: parsed.data.keys.p256dh,
    p_auth: parsed.data.keys.auth,
    p_user_agent: userAgent,
  });
  if (error) {
    console.error("savePushSubscription failed:", error.code);
    return { ok: false, message: PUSH_SAVE_ERROR };
  }
  return { ok: true };
}

/** Stop push reminders on this device. RLS only lets users remove their own devices. */
export async function removePushSubscription(endpoint: unknown): Promise<PushActionResult> {
  const parsed = pushEndpointSchema.safeParse(endpoint);
  if (!parsed.success) return { ok: false, message: "Không tắt được. Vui lòng thử lại." };

  const { supabase } = await requireUser();
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", parsed.data);
  if (error) {
    console.error("removePushSubscription failed:", error.code);
    return { ok: false, message: "Không tắt được. Vui lòng thử lại." };
  }
  return { ok: true };
}

export type CalendarFeedResult = { ok: true; url?: string } | { ok: false; message: string };

const FEED_ERROR = "Không lưu được link đồng bộ. Vui lòng thử lại.";

/**
 * Make a new secret calendar link (Task 12.2), replacing the old one, which stops working at
 * once. Only the token's hash is saved; the link is returned to show once.
 */
export async function createCalendarFeed(): Promise<CalendarFeedResult> {
  const { supabase, userId } = await requireUser();
  const token = generateFeedToken();
  const tokenHash = hashFeedToken(token);

  // Update first, insert if there was no link (users may not read the hash, so no upsert).
  const updated = await supabase
    .from("calendar_feeds")
    .update({ token_hash: tokenHash })
    .eq("user_id", userId)
    .select("user_id");
  let error = updated.error;
  if (!error && (updated.data ?? []).length === 0) {
    ({ error } = await supabase.from("calendar_feeds").insert({ token_hash: tokenHash }));
  }
  if (error) {
    console.error("createCalendarFeed failed:", error.code, error.message);
    return { ok: false, message: FEED_ERROR };
  }

  const origin = (await headers()).get("origin") ?? "http://localhost:3000";
  refresh();
  return { ok: true, url: feedUrl(origin, token) };
}

/** Turn the calendar link off: calendar apps get "not found" from then on. */
export async function deleteCalendarFeed(): Promise<CalendarFeedResult> {
  const { supabase, userId } = await requireUser();
  const { error } = await supabase.from("calendar_feeds").delete().eq("user_id", userId);
  if (error) {
    console.error("deleteCalendarFeed failed:", error.code, error.message);
    return { ok: false, message: "Không tắt được link đồng bộ. Vui lòng thử lại." };
  }
  refresh();
  return { ok: true };
}
