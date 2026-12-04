import { toDateKey } from "@/lib/utils/date";

import {
  type DayBar,
  type PerDay,
  type WeekBar,
  addToDay,
  lastSevenDays,
  lastWeeks,
  statsStartKey,
  weekTotals,
} from "./buckets";

/** The focus_sessions columns the statistics need (Task 9.2). */
export type StatsFocusSession = { minutes: number; ended_at: string };

export type FocusStats = {
  /** Minutes of finished focus phases today, this week, last week. */
  today: number;
  thisWeek: number;
  lastWeek: number;
  /** Minutes per day for the last 7 days and per week for the last 8 weeks, oldest first. */
  days: DayBar[];
  weeks: WeekBar[];
  /** Minutes in the whole 8-week window (0 = nothing to chart yet). */
  total: number;
};

/** Focus minutes per day and week, counted on the day the phase ended (user's timezone). */
export function buildFocusStats(
  sessions: StatsFocusSession[],
  now: Date,
  timeZone: string,
): FocusStats {
  const todayKey = toDateKey(now, timeZone);
  const windowStart = statsStartKey(todayKey);
  const perDay: PerDay = new Map();
  let total = 0;

  for (const session of sessions) {
    const key = toDateKey(new Date(session.ended_at), timeZone);
    if (key < windowStart || key > todayKey) continue;
    addToDay(perDay, key, session.minutes);
    total += session.minutes;
  }

  return {
    today: perDay.get(todayKey) ?? 0,
    ...weekTotals(perDay, todayKey),
    days: lastSevenDays(perDay, todayKey),
    weeks: lastWeeks(perDay, todayKey),
    total,
  };
}

/** "45 phút", "2 giờ", "1 giờ 25 phút". */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} phút`;
  return rest === 0 ? `${hours} giờ` : `${hours} giờ ${rest} phút`;
}
