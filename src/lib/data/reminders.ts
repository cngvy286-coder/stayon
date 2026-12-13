import { CUSTOM_REMINDER_COLUMNS, type CustomReminder } from "@/types/reminder";

import { requireUser } from "./events";

/**
 * The signed-in user's own reminders (Task 16.1), oldest first. RLS limits rows to the user.
 * Returns null when they can't be read (e.g. the migration hasn't been run), so event and
 * task reminders keep working.
 */
export async function getCustomReminders(): Promise<CustomReminder[] | null> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("reminders")
    .select(CUSTOM_REMINDER_COLUMNS)
    .order("remind_at", { ascending: true });

  if (error) {
    console.error("Could not load reminders:", error.code, error.message);
    return null;
  }
  return (data ?? []) as CustomReminder[];
}
