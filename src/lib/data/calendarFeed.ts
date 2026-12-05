import { requireUser } from "./events";

/** Whether the user has a calendar link, and when it was made (Task 12.2). Never the hash. */
export async function getCalendarFeedStatus(): Promise<{ createdAt: string } | null> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("calendar_feeds").select("created_at").maybeSingle();

  if (error) {
    throw new Error(`Could not load calendar feed: ${error.message}`);
  }
  const row = data as { created_at: string } | null;
  return row ? { createdAt: row.created_at } : null;
}
