import { type Reminder, buildReminders } from "@/lib/reminders/schedule";
import { expandRecurringEvents } from "@/lib/schedule/recurrence";
import { addDays, startOfWeek, toDateKey } from "@/lib/utils/date";
import type { CalendarEvent } from "@/types/event";
import type { CustomReminder } from "@/types/reminder";
import type { Task } from "@/types/task";

/**
 * One user's reminders that are due now: fire time already passed, by at most
 * REMINDER_GRACE_MS (10 minutes), so a missed cron run still sends them.
 * Same ids, titles and links as the in-tab reminders (Task 4.2).
 */
export function dueReminders(
  storedEvents: CalendarEvent[],
  tasks: Task[],
  now: Date,
  timeZone: string,
  custom: CustomReminder[] = [],
): Reminder[] {
  // The window can touch last week (Monday just after midnight) or next week
  // (a 1-day reminder on Sunday), so expand repeating series for all three.
  const thisWeek = startOfWeek(toDateKey(now, timeZone));
  const repeating = storedEvents.filter((event) => event.repeat_days);
  const events = [
    ...expandRecurringEvents(storedEvents, thisWeek, timeZone),
    ...expandRecurringEvents(repeating, addDays(thisWeek, -7), timeZone),
    ...expandRecurringEvents(repeating, addDays(thisWeek, 7), timeZone),
  ];

  // Each occurrence has its own start time, so ids (item + fire time) stay unique.
  return buildReminders(events, tasks, now, timeZone, custom).filter(
    (reminder) => new Date(reminder.fireAt).getTime() <= now.getTime(),
  );
}
