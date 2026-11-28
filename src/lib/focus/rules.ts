import { isoWeekday, isoWeekdayLabel, minutesOfDay, toDateKey } from "@/lib/utils/date";
import type { BlockRule } from "@/types/blockRule";

/** Same rule as the block_rules_domain_format check constraint in the database. */
const DOMAIN_PATTERN = /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

/**
 * Turn whatever the user typed or pasted into the hostname we store:
 * "https://www.Facebook.com:443/home?x=1" -> "facebook.com".
 * Returns null when it isn't a valid domain.
 */
export function normalizeDomain(input: string): string | null {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return null;

  let hostname: string;
  try {
    // URL handles schemes, ports, paths, queries and international names (punycode).
    hostname = new URL(trimmed.includes("://") ? trimmed : `http://${trimmed}`).hostname;
  } catch {
    return null;
  }

  hostname = hostname.replace(/\.$/, "").replace(/^www\./, "");
  if (hostname.length > 253 || !DOMAIN_PATTERN.test(hostname)) return null;
  return hostname;
}

/** "08:00:00" or "08:00" -> 480 */
export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/** "08:00:00" -> "08:00" */
export function formatTime(time: string): string {
  return time.slice(0, 5);
}

/** The window ends the next day (e.g. 22:00 → 01:00). */
export function crossesMidnight(rule: Pick<BlockRule, "start_time" | "end_time">): boolean {
  return timeToMinutes(rule.end_time) < timeToMinutes(rule.start_time);
}

/**
 * Is the rule blocking right now, in the user's timezone?
 * An overnight window belongs to the weekday it starts on: "Mon 22:00 → 01:00" also blocks
 * Tuesday 00:00–01:00.
 */
export function isRuleActive(
  rule: Pick<BlockRule, "days_of_week" | "start_time" | "end_time" | "enabled">,
  now: Date,
  timeZone: string,
): boolean {
  if (!rule.enabled) return false;
  const today = isoWeekday(toDateKey(now, timeZone));
  const yesterday = today === 1 ? 7 : today - 1;
  const minute = minutesOfDay(now, timeZone);
  const start = timeToMinutes(rule.start_time);
  const end = timeToMinutes(rule.end_time);

  if (start < end) {
    return rule.days_of_week.includes(today) && minute >= start && minute < end;
  }
  return (
    (rule.days_of_week.includes(today) && minute >= start) ||
    (rule.days_of_week.includes(yesterday) && minute < end)
  );
}

/**
 * Short Vietnamese label for a set of ISO weekdays:
 * all 7 -> "Mỗi ngày"; runs of 3+ consecutive days -> "T2–T6"; otherwise "T2, T4, CN".
 */
export function formatDays(days: readonly number[]): string {
  const sorted = [...new Set(days)].filter((d) => d >= 1 && d <= 7).sort((a, b) => a - b);
  if (sorted.length === 7) return "Mỗi ngày";

  const parts: string[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    const run = sorted.slice(i, j + 1);
    if (run.length >= 3) {
      parts.push(`${isoWeekdayLabel(run[0])}–${isoWeekdayLabel(run[run.length - 1])}`);
    } else {
      parts.push(...run.map(isoWeekdayLabel));
    }
    i = j + 1;
  }
  return parts.join(", ");
}
