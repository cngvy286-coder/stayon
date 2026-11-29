import type { BlockRule } from "@/types/blockRule";

import { requireUser } from "./events";

const BLOCK_RULE_COLUMNS =
  "id, domain, days_of_week, start_time, end_time, enabled, created_at, updated_at";

/** The signed-in user's focus rules, by domain then start time. RLS limits rows to the user. */
export async function getBlockRules(): Promise<BlockRule[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("block_rules")
    .select(BLOCK_RULE_COLUMNS)
    .order("domain")
    .order("start_time");

  if (error) {
    throw new Error(`Could not load block rules: ${error.message}`);
  }
  return (data ?? []) as BlockRule[];
}

/** Whether the user has at least one rule switched on (to remind them before a focus session). */
export async function hasEnabledBlockRules(): Promise<boolean> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("block_rules")
    .select("id")
    .eq("enabled", true)
    .limit(1);

  if (error) {
    throw new Error(`Could not load block rules: ${error.message}`);
  }
  return (data ?? []).length > 0;
}
