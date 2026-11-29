import { DEFAULT_TIMEZONE, isValidTimeZone, timezoneOffsetMs } from "./date";

/** Shown first in the picker: Vietnam, then places STAYON users are likely to be. */
export const POPULAR_TIMEZONES = [
  DEFAULT_TIMEZONE,
  "Asia/Bangkok",
  "Asia/Singapore",
  "Asia/Shanghai",
  "Asia/Seoul",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Europe/London",
  "Europe/Paris",
  "America/New_York",
  "America/Los_Angeles",
  "UTC",
];

export type TimezoneOption = { value: string; label: string };

/** "+07:00" style offset for a number of minutes. */
export function formatOffset(minutes: number): string {
  const sign = minutes < 0 ? "-" : "+";
  const abs = Math.abs(minutes);
  return `${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
}

/** Every IANA timezone this runtime knows (≈400), or the popular ones on old runtimes. */
export function supportedTimezones(): string[] {
  return typeof Intl.supportedValuesOf === "function"
    ? Intl.supportedValuesOf("timeZone")
    : POPULAR_TIMEZONES;
}

/** The runtime's own name for a zone (aliases such as Asia/Saigon and Asia/Ho_Chi_Minh match). */
function canonicalZone(timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone }).resolvedOptions().timeZone;
}

/**
 * The listed zone that is `zone` (exactly or as an alias, e.g. the browser's "Asia/Saigon"
 * matches "Asia/Ho_Chi_Minh"), or null.
 */
export function findListedZone(zone: string, listed: readonly string[]): string | null {
  if (listed.includes(zone)) return zone;
  if (!isValidTimeZone(zone)) return null;
  const target = canonicalZone(zone);
  return listed.find((candidate) => canonicalZone(candidate) === target) ?? null;
}

function option(timeZone: string, now: Date): TimezoneOption & { offset: number } {
  const offset = Math.round(timezoneOffsetMs(now, timeZone) / 60_000);
  return { value: timeZone, label: `(GMT${formatOffset(offset)}) ${timeZone}`, offset };
}

/**
 * Options for the timezone picker with their current offset (summer time included),
 * popular ones first, then all others by offset and name. `current` is always included,
 * even if the runtime's list lacks it.
 */
export function timezoneOptions(
  now: Date,
  current: string,
  all: readonly string[] = supportedTimezones(),
): { popular: TimezoneOption[]; others: TimezoneOption[] } {
  const popularSet = new Set(POPULAR_TIMEZONES.filter(isValidTimeZone));
  // Runtimes list old names for some zones (Node: "Asia/Saigon" for Asia/Ho_Chi_Minh),
  // so skip anything that is the same zone as a popular one.
  const popularCanonical = new Set([...popularSet].map(canonicalZone));
  const rest = new Set(
    all.filter(
      (zone) =>
        !popularSet.has(zone) &&
        isValidTimeZone(zone) &&
        !popularCanonical.has(canonicalZone(zone)),
    ),
  );
  if (isValidTimeZone(current) && !popularSet.has(current)) rest.add(current);

  const strip = ({ value, label }: TimezoneOption) => ({ value, label });
  return {
    popular: [...popularSet].map((zone) => strip(option(zone, now))),
    others: [...rest]
      .map((zone) => option(zone, now))
      .sort((a, b) => a.offset - b.offset || a.value.localeCompare(b.value))
      .map(strip),
  };
}
