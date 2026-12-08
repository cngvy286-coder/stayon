import type { OnboardingFacts } from "@/lib/onboarding/steps";
import type { createClient } from "@/lib/supabase/server";

import { requireUser } from "./events";

export type OnboardingData = Omit<OnboardingFacts, "notificationsOn">;

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

/** True when the user has at least one row in `table`. RLS keeps it to their own rows. */
async function hasRow(
  supabase: SupabaseClient,
  table: "events" | "tasks" | "focus_sessions",
): Promise<boolean> {
  try {
    const { data, error } = await supabase.from(table).select("id").limit(1);
    // An error (e.g. a table not migrated yet) counts as "not done" so the dashboard still loads.
    return !error && (data?.length ?? 0) > 0;
  } catch {
    return false;
  }
}

/** Which first steps the user has done, from one tiny query per table (Task 15.2). */
export async function readOnboarding(supabase: SupabaseClient): Promise<OnboardingData> {
  const [hasEvent, hasTask, hasFocusSession] = await Promise.all([
    hasRow(supabase, "events"),
    hasRow(supabase, "tasks"),
    hasRow(supabase, "focus_sessions"),
  ]);
  return { hasEvent, hasTask, hasFocusSession };
}

/** Server-only: the signed-in user's onboarding facts. */
export async function getOnboarding(): Promise<OnboardingData> {
  const { supabase } = await requireUser();
  return readOnboarding(supabase);
}
