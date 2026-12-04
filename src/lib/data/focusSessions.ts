import type { StatsFocusSession } from "@/lib/stats/focusStats";

import { requireUser } from "./events";

/**
 * The user's finished focus phases since `since` (Task 9.2), only the columns Thống kê uses.
 * Server-only; RLS limits rows to the signed-in user.
 */
export async function getFocusSessions(since: Date): Promise<StatsFocusSession[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("focus_sessions")
    .select("minutes, ended_at")
    .gte("ended_at", since.toISOString());

  if (error) {
    throw new Error(`Could not load focus sessions: ${error.message}`);
  }
  return (data ?? []) as StatsFocusSession[];
}
