/** Values allowed by the reminders.repeat check constraint (Task 16.1); null = once. */
export const CUSTOM_REMINDER_REPEATS = ["daily", "weekdays", "weekly"] as const;
export type CustomReminderRepeat = (typeof CUSTOM_REMINDER_REPEATS)[number];

/** A row of public.reminders as the app reads it. Times are ISO strings in UTC. */
export type CustomReminder = {
  id: string;
  title: string;
  note: string | null;
  /** First time it fires; repeats keep the same local time of day. */
  remind_at: string;
  repeat: CustomReminderRepeat | null;
  created_at: string;
};

export const CUSTOM_REMINDER_COLUMNS = "id, title, note, remind_at, repeat, created_at";
