import {
  addDays,
  isoWeekday,
  minutesOfDay,
  timezoneOffsetMs,
  toDateKey,
  zonedTimeToUtc,
} from "@/lib/utils/date";
import type { CalendarEvent } from "@/types/event";
import type { Task } from "@/types/task";

/** What the .ics export needs from a task. */
export type IcsTask = Pick<Task, "id" | "title" | "note" | "due_at" | "remind_before_minutes">;

export type IcsInput = {
  /** One-off events and repeating series as stored (not expanded). */
  events: CalendarEvent[];
  /** Open tasks with a deadline. */
  tasks: IcsTask[];
  /** The user's IANA time zone (Cài đặt). */
  timeZone: string;
  now: Date;
};

const CRLF = "\r\n";
const MAX_LINE_OCTETS = 75;
const ICS_WEEKDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"]; // ISO 1..7
/** SEQUENCE counts minutes since this date, so every new export is "newer" than the last import. */
const SEQUENCE_EPOCH = Date.UTC(2026, 0, 1);

/** TEXT value escaping (RFC 5545 §3.3.11). */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

/** Fold a content line to at most 75 octets per line, never splitting a UTF-8 character (§3.1). */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const charSize = encoder.encode(char).length;
    // Continuation lines start with a space, which counts towards their 75 octets.
    const limit = parts.length === 0 ? MAX_LINE_OCTETS : MAX_LINE_OCTETS - 1;
    if (size + charSize > limit) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += charSize;
  }
  parts.push(current);
  return parts.join(`${CRLF} `);
}

/** 2026-12-05T01:30:00.000Z -> 20261205T013000Z */
function utcStamp(date: Date): string {
  return date
    .toISOString()
    .replace(/\.\d{3}Z$/, "Z")
    .replace(/[-:]/g, "");
}

/** Local wall-clock time "YYYYMMDDTHHMMSS" of `key` + `minutes` (for TZID values). */
function localStamp(key: string, minutes: number): string {
  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  return `${key.replace(/-/g, "")}T${hh}${mm}00`;
}

/**
 * A VTIMEZONE for zones without daylight saving (e.g. Asia/Ho_Chi_Minh), so apps that need one
 * get the right offset. Zones with DST get none: apps then use the IANA name in TZID.
 */
function vtimezone(timeZone: string, now: Date): string[] {
  const year = now.getUTCFullYear();
  const winter = timezoneOffsetMs(new Date(Date.UTC(year, 0, 1)), timeZone);
  const summer = timezoneOffsetMs(new Date(Date.UTC(year, 6, 1)), timeZone);
  if (winter !== summer) return [];

  const totalMinutes = Math.round(winter / 60000);
  const sign = totalMinutes < 0 ? "-" : "+";
  const abs = Math.abs(totalMinutes);
  const offset = `${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}${String(abs % 60).padStart(2, "0")}`;
  return [
    "BEGIN:VTIMEZONE",
    `TZID:${timeZone}`,
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    `TZOFFSETFROM:${offset}`,
    `TZOFFSETTO:${offset}`,
    "END:STANDARD",
    "END:VTIMEZONE",
  ];
}

function alarm(minutesBefore: number | null, title: string): string[] {
  if (minutesBefore === null) return [];
  return [
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(title)}`,
    `TRIGGER:-PT${minutesBefore}M`,
    "END:VALARM",
  ];
}

/** The first day on or after the series' first date that is one of its weekdays (as STAYON shows). */
function firstOccurrence(firstDate: string, days: number[]): string | null {
  for (let i = 0; i < 7; i++) {
    const day = addDays(firstDate, i);
    if (days.includes(isoWeekday(day))) return day;
  }
  return null;
}

function eventLines(event: CalendarEvent, timeZone: string): string[] {
  const head = [`UID:event-${event.id}@stayon`, `SUMMARY:${escapeText(event.title)}`];
  const note = event.note ? [`DESCRIPTION:${escapeText(event.note)}`] : [];
  const reminder = alarm(event.remind_before_minutes, event.title);

  if (!event.repeat_days || event.repeat_days.length === 0) {
    return [
      ...head,
      `DTSTART:${utcStamp(new Date(event.start_at))}`,
      `DTEND:${utcStamp(new Date(event.end_at))}`,
      ...note,
      ...reminder,
    ];
  }

  // Repeating weekly: keep the local start time and the duration on every chosen weekday.
  const start = new Date(event.start_at);
  const startMin = minutesOfDay(start, timeZone);
  const durationMin = Math.round((new Date(event.end_at).getTime() - start.getTime()) / 60000);
  const first = firstOccurrence(toDateKey(start, timeZone), event.repeat_days);
  if (!first || (event.repeat_until && first > event.repeat_until)) return [];

  const endKey = addDays(first, Math.floor((startMin + durationMin) / 1440));
  const endMin = (startMin + durationMin) % 1440;
  const days = [...event.repeat_days]
    .sort((a, b) => a - b)
    .map((day) => ICS_WEEKDAYS[day - 1])
    .join(",");
  // UNTIL must be UTC when DTSTART has a TZID: the last moment of repeat_until, local time.
  const until = event.repeat_until
    ? `;UNTIL=${utcStamp(new Date(zonedTimeToUtc(addDays(event.repeat_until, 1), 0, timeZone).getTime() - 1000))}`
    : "";

  return [
    ...head,
    `DTSTART;TZID=${timeZone}:${localStamp(first, startMin)}`,
    `DTEND;TZID=${timeZone}:${localStamp(endKey, endMin)}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${days}${until}`,
    ...note,
    ...reminder,
  ];
}

function taskLines(task: IcsTask): string[] {
  if (!task.due_at) return [];
  const title = `📌 ${task.title}`;
  return [
    `UID:task-${task.id}@stayon`,
    `SUMMARY:${escapeText(title)}`,
    // No DTEND: the entry is a moment, the deadline itself.
    `DTSTART:${utcStamp(new Date(task.due_at))}`,
    `DESCRIPTION:${escapeText(task.note ? `Hạn chót công việc.\n${task.note}` : "Hạn chót công việc.")}`,
    ...alarm(task.remind_before_minutes, title),
  ];
}

/**
 * The user's timetable and task deadlines as an iCalendar file (RFC 5545) for Google Calendar,
 * Apple Calendar and others (Task 12.1). Fixed UIDs plus an always-growing SEQUENCE let a later
 * import update earlier entries instead of duplicating them.
 */
export function buildIcs({ events, tasks, timeZone, now }: IcsInput): string {
  const stamp = utcStamp(now);
  const sequence = Math.max(0, Math.floor((now.getTime() - SEQUENCE_EPOCH) / 60000));
  const wrap = (lines: string[]) =>
    lines.length === 0
      ? []
      : [
          "BEGIN:VEVENT",
          lines[0],
          `DTSTAMP:${stamp}`,
          `SEQUENCE:${sequence}`,
          ...lines.slice(1),
          "END:VEVENT",
        ];

  const hasRepeating = events.some((event) => event.repeat_days && event.repeat_days.length > 0);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//STAYON//Thoi khoa bieu//VI",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:STAYON",
    `X-WR-TIMEZONE:${timeZone}`,
    ...(hasRepeating ? vtimezone(timeZone, now) : []),
    ...events.flatMap((event) => wrap(eventLines(event, timeZone))),
    ...tasks.flatMap((task) => wrap(taskLines(task))),
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join(CRLF) + CRLF;
}
