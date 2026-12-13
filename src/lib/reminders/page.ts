import { addDays, formatLongDate, formatMinutes, minutesOfDay, toDateKey } from "@/lib/utils/date";
import type { CustomReminder } from "@/types/reminder";

import { CUSTOM_REPEAT_LABELS, nextOccurrence } from "./custom";
import type { Reminder } from "./schedule";

/** How far ahead the Nhắc nhở page lists reminders (Task 16.1). */
export const UPCOMING_DAYS = 7;

export type UpcomingItem = Reminder & { time: string };
export type UpcomingDay = { dayKey: string; label: string; items: UpcomingItem[] };

/** "Hôm nay" / "Ngày mai" / "Thứ Năm, 10/12/2026". */
export function dayLabel(dayKey: string, todayKey: string): string {
  if (dayKey === todayKey) return "Hôm nay";
  if (dayKey === addDays(todayKey, 1)) return "Ngày mai";
  return formatLongDate(dayKey);
}

/** Reminders from now on, grouped by local day, each with its local time "15:00". */
export function groupUpcoming(reminders: Reminder[], now: Date, timeZone: string): UpcomingDay[] {
  const todayKey = toDateKey(now, timeZone);
  const days = new Map<string, UpcomingItem[]>();
  for (const reminder of reminders) {
    const fireAt = new Date(reminder.fireAt);
    if (fireAt < now) continue;
    const key = toDateKey(fireAt, timeZone);
    const item = { ...reminder, time: formatMinutes(minutesOfDay(fireAt, timeZone)) };
    days.set(key, [...(days.get(key) ?? []), item]);
  }
  return [...days.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dayKey, items]) => ({ dayKey, label: dayLabel(dayKey, todayKey), items }));
}

/** One of the user's own reminders, ready for the list and the edit form. */
export type CustomReminderView = {
  id: string;
  title: string;
  note: string | null;
  /** Form values, in the user's timezone. */
  date: string;
  time: string;
  repeat: string;
  /** "15:00 · Hằng ngày" / "15:00, Thứ Năm, 10/12/2026". */
  schedule: string;
  /** "Lần tới: Ngày mai 15:00", or null when it won't fire again. */
  next: string | null;
  past: boolean;
};

export function toCustomReminderView(
  reminder: CustomReminder,
  now: Date,
  timeZone: string,
): CustomReminderView {
  const first = new Date(reminder.remind_at);
  const date = toDateKey(first, timeZone);
  const time = formatMinutes(minutesOfDay(first, timeZone));
  const next = nextOccurrence(reminder, now, timeZone);
  const todayKey = toDateKey(now, timeZone);

  return {
    id: reminder.id,
    title: reminder.title,
    note: reminder.note,
    date,
    time,
    repeat: reminder.repeat ?? "",
    schedule: reminder.repeat
      ? `${time} · ${CUSTOM_REPEAT_LABELS[reminder.repeat]}`
      : `${time}, ${formatLongDate(date)}`,
    next:
      next && reminder.repeat
        ? `Lần tới: ${dayLabel(toDateKey(next, timeZone), todayKey)} ${formatMinutes(minutesOfDay(next, timeZone))}`
        : null,
    past: next === null,
  };
}

/** Default date and time for a new reminder: the next full hour. */
export function defaultReminderSlot(now: Date, timeZone: string): { date: string; time: string } {
  const nextHour = new Date(Math.floor(now.getTime() / 3_600_000) * 3_600_000 + 3_600_000);
  return {
    date: toDateKey(nextHour, timeZone),
    time: formatMinutes(minutesOfDay(nextHour, timeZone)),
  };
}
