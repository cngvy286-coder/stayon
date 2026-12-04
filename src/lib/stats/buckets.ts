import { addDays, formatDayMonth, startOfWeek, weekdayLabel } from "@/lib/utils/date";

/** How far back the charts go: this week plus the 7 before it. */
export const STATS_WEEKS = 8;

export type DayBar = { key: string; label: string; count: number; isToday: boolean };
export type WeekBar = { start: string; label: string; count: number; isCurrent: boolean };

/** Totals per local date ("YYYY-MM-DD" → amount). */
export type PerDay = Map<string, number>;

/** First day of the data the stats page loads (Monday 7 weeks before this week). */
export function statsStartKey(todayKey: string): string {
  return addDays(startOfWeek(todayKey), -7 * (STATS_WEEKS - 1));
}

export function addToDay(perDay: PerDay, key: string, amount: number) {
  perDay.set(key, (perDay.get(key) ?? 0) + amount);
}

/** Sum of the days from `from` to `to`, both included. */
export function sumBetween(perDay: PerDay, from: string, to: string): number {
  let total = 0;
  for (const [key, amount] of perDay) if (key >= from && key <= to) total += amount;
  return total;
}

/** The last 7 days, oldest first, today last. */
export function lastSevenDays(perDay: PerDay, todayKey: string): DayBar[] {
  return Array.from({ length: 7 }, (_, i) => {
    const key = addDays(todayKey, i - 6);
    return {
      key,
      label: weekdayLabel(key),
      count: perDay.get(key) ?? 0,
      isToday: key === todayKey,
    };
  });
}

/** The last STATS_WEEKS weeks (Mon–Sun), oldest first, this week last. */
export function lastWeeks(perDay: PerDay, todayKey: string): WeekBar[] {
  const thisWeekStart = startOfWeek(todayKey);
  return Array.from({ length: STATS_WEEKS }, (_, i) => {
    const start = addDays(thisWeekStart, -7 * (STATS_WEEKS - 1 - i));
    return {
      start,
      label: formatDayMonth(start),
      count: sumBetween(perDay, start, addDays(start, 6)),
      isCurrent: start === thisWeekStart,
    };
  });
}

/** This week so far and the whole week before it. */
export function weekTotals(perDay: PerDay, todayKey: string) {
  const thisWeekStart = startOfWeek(todayKey);
  return {
    thisWeek: sumBetween(perDay, thisWeekStart, todayKey),
    lastWeek: sumBetween(perDay, addDays(thisWeekStart, -7), addDays(thisWeekStart, -1)),
  };
}
