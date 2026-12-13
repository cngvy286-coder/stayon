import { addDays, isoWeekday, minutesOfDay, toDateKey, zonedTimeToUtc } from "@/lib/utils/date";
import type { CustomReminder, CustomReminderRepeat } from "@/types/reminder";

/** Labels for the repeat choices, in the form and on the list. */
export const CUSTOM_REPEAT_LABELS: Record<CustomReminderRepeat, string> = {
  daily: "Hằng ngày",
  weekdays: "Thứ Hai đến Thứ Sáu",
  weekly: "Hằng tuần",
};

/** Longest window asked for (the 7-day list plus a margin), so a bad range can't loop forever. */
const MAX_DAYS = 31;

function repeatsOn(repeat: CustomReminderRepeat, dayKey: string, firstDayKey: string): boolean {
  const weekday = isoWeekday(dayKey);
  if (repeat === "daily") return true;
  if (repeat === "weekdays") return weekday <= 5;
  return weekday === isoWeekday(firstDayKey);
}

/**
 * Every time `reminder` fires between `from` and `to` (both included), oldest first.
 * A repeating reminder fires at the same local time of day as its first time, from that
 * first day on, so 15:00 stays 15:00 in the user's timezone.
 */
export function customOccurrences(
  reminder: Pick<CustomReminder, "remind_at" | "repeat">,
  from: Date,
  to: Date,
  timeZone: string,
): Date[] {
  const first = new Date(reminder.remind_at);
  if (Number.isNaN(first.getTime()) || to < from) return [];
  const inRange = (instant: Date) => instant >= from && instant <= to;

  if (!reminder.repeat) return inRange(first) ? [first] : [];
  if (first > to) return [];

  const minutes = minutesOfDay(first, timeZone);
  const firstDay = toDateKey(first, timeZone);
  // One day of margin on each side covers any timezone offset.
  const startDay = [firstDay, addDays(toDateKey(from, timeZone), -1)].sort().at(-1)!;
  const endDay = addDays(toDateKey(to, timeZone), 1);

  const result: Date[] = [];
  for (let day = startDay, i = 0; day <= endDay && i <= MAX_DAYS; day = addDays(day, 1), i++) {
    if (!repeatsOn(reminder.repeat, day, firstDay)) continue;
    const instant = zonedTimeToUtc(day, minutes, timeZone);
    if (instant >= first && inRange(instant)) result.push(instant);
  }
  return result;
}

/** The next time `reminder` fires at or after `now`, or null if it never will again. */
export function nextOccurrence(
  reminder: Pick<CustomReminder, "remind_at" | "repeat">,
  now: Date,
  timeZone: string,
): Date | null {
  const first = new Date(reminder.remind_at);
  if (Number.isNaN(first.getTime())) return null;
  if (first >= now) return first;
  if (!reminder.repeat) return null;
  // Weekly is the longest gap, so 8 days always contain the next one.
  return (
    customOccurrences(reminder, now, new Date(now.getTime() + 8 * 86_400_000), timeZone)[0] ?? null
  );
}
