import { DEFAULT_TIMEZONE, isValidTimeZone } from "@/lib/utils/date";

import { requireUser } from "./events";

/** The signed-in user's display name from their profile, or null if they haven't set one. */
export async function getDisplayName(): Promise<string | null> {
  const { supabase, userId } = await requireUser();
  const { data } = await supabase.from("profiles").select("display_name").eq("id", userId).single();
  const name = (data as { display_name?: string | null } | null)?.display_name?.trim();
  return name ? name : null;
}

export type Profile = {
  email: string;
  displayName: string;
  timezone: string;
};

/** What Cài đặt shows: email (from the verified JWT), display name and timezone. */
export async function getProfile(): Promise<Profile> {
  const { supabase, userId } = await requireUser();
  const [{ data: claims }, { data }] = await Promise.all([
    supabase.auth.getClaims(),
    supabase.from("profiles").select("display_name, timezone").eq("id", userId).single(),
  ]);
  const row = data as { display_name?: string | null; timezone?: string | null } | null;
  const email = claims?.claims?.email;
  return {
    email: typeof email === "string" ? email : "",
    displayName: row?.display_name?.trim() ?? "",
    timezone: row?.timezone && isValidTimeZone(row.timezone) ? row.timezone : DEFAULT_TIMEZONE,
  };
}
