import { describe, expect, it } from "vitest";

import type { CalendarEvent } from "@/types/event";

import { type IcsTask, buildIcs, escapeText, foldLine } from "./ics";

const VN = "Asia/Ho_Chi_Minh";
const NOW = new Date("2026-12-05T03:00:00.000Z"); // 05/12 10:00 in Vietnam

function event(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: "e1",
    title: "Toán cao cấp",
    note: null,
    start_at: "2026-12-07T00:30:00.000Z", // Mon 07:30 VN
    end_at: "2026-12-07T02:00:00.000Z",
    color: "brand",
    repeat_days: null,
    repeat_until: null,
    remind_before_minutes: null,
    ...overrides,
  };
}

const task: IcsTask = {
  id: "t1",
  title: "Nộp báo cáo",
  note: null,
  due_at: "2026-12-08T10:00:00.000Z", // 17:00 VN
  remind_before_minutes: null,
};

/** The file, unfolded, as lines. */
function lines(ics: string): string[] {
  return ics.replace(/\r\n /g, "").split("\r\n");
}

/** The lines of the VEVENT with this UID. */
function vevent(ics: string, uid: string): string[] {
  const all = lines(ics);
  const at = all.indexOf(`UID:${uid}`);
  expect(at).toBeGreaterThan(0);
  const begin = all.lastIndexOf("BEGIN:VEVENT", at);
  const end = all.indexOf("END:VEVENT", at);
  return all.slice(begin, end + 1);
}

const build = (events: CalendarEvent[] = [], tasks: IcsTask[] = []) =>
  buildIcs({ events, tasks, timeZone: VN, now: NOW });

describe("escapeText / foldLine", () => {
  it("escapes backslash, semicolon, comma and new lines", () => {
    expect(escapeText("a\\b;c,d\ne\r\nf")).toBe("a\\\\b\\;c\\,d\\ne\\nf");
  });

  it("folds at 75 octets without breaking Vietnamese letters", () => {
    const line = `SUMMARY:${"Ôn tập Tiếng Việt ".repeat(10)}`;
    const folded = foldLine(line);
    const parts = folded.split("\r\n");
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) {
      expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    }
    expect(parts.slice(1).every((part) => part.startsWith(" "))).toBe(true);
    expect(folded.replace(/\r\n /g, "")).toBe(line);
  });

  it("leaves short lines alone", () => {
    expect(foldLine("VERSION:2.0")).toBe("VERSION:2.0");
  });
});

describe("buildIcs", () => {
  it("is a calendar with CRLF line endings", () => {
    const ics = build();
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).not.toMatch(/[^\r]\n/);
    expect(lines(ics)).toContain("X-WR-CALNAME:STAYON");
  });

  it("writes a one-off event in UTC with a fixed UID, note and reminder", () => {
    const ics = build([event({ note: "Phòng B2, mang máy tính", remind_before_minutes: 15 })]);
    const lines = vevent(ics, "event-e1@stayon");
    expect(lines).toEqual(
      expect.arrayContaining([
        "SUMMARY:Toán cao cấp",
        "DTSTART:20261207T003000Z",
        "DTEND:20261207T020000Z",
        "DESCRIPTION:Phòng B2\\, mang máy tính",
        "DTSTAMP:20261205T030000Z",
        "TRIGGER:-PT15M",
        "BEGIN:VALARM",
      ]),
    );
    expect(lines.some((line) => line.startsWith("RRULE"))).toBe(false);
  });

  it("keeps a weekly series as one repeating entry in local time", () => {
    const ics = build([
      event({
        start_at: "2026-12-02T00:30:00.000Z", // Wed 07:30 VN
        end_at: "2026-12-02T02:00:00.000Z",
        repeat_days: [3, 1],
        repeat_until: "2026-12-31",
      }),
    ]);
    const lines = vevent(ics, "event-e1@stayon");
    expect(lines).toEqual(
      expect.arrayContaining([
        "DTSTART;TZID=Asia/Ho_Chi_Minh:20261202T073000",
        "DTEND;TZID=Asia/Ho_Chi_Minh:20261202T090000",
        // Last moment of 31/12 in Vietnam, in UTC.
        "RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20261231T165959Z",
      ]),
    );
    // Vietnam has no daylight saving, so a fixed VTIMEZONE is included.
    expect(ics).toContain("BEGIN:VTIMEZONE\r\nTZID:Asia/Ho_Chi_Minh\r\n");
    expect(ics).toContain("TZOFFSETTO:+0700");
  });

  it("starts a series on its first chosen weekday, as STAYON shows it", () => {
    const ics = build([
      event({
        start_at: "2026-12-01T00:30:00.000Z", // Tue, but the series is Mondays only
        end_at: "2026-12-01T02:00:00.000Z",
        repeat_days: [1],
      }),
    ]);
    const lines = vevent(ics, "event-e1@stayon");
    expect(lines).toContain("DTSTART;TZID=Asia/Ho_Chi_Minh:20261207T073000");
    expect(lines).toContain("RRULE:FREQ=WEEKLY;BYDAY=MO");
  });

  it("skips a series whose first chosen weekday is after its end date", () => {
    const ics = build([
      event({
        start_at: "2026-12-01T00:30:00.000Z", // Tue
        end_at: "2026-12-01T02:00:00.000Z",
        repeat_days: [1],
        repeat_until: "2026-12-05",
      }),
    ]);
    expect(ics).not.toContain("BEGIN:VEVENT");
  });

  it("handles a repeating event that runs past midnight", () => {
    const ics = build([
      event({
        start_at: "2026-12-07T15:00:00.000Z", // Mon 22:00 VN
        end_at: "2026-12-07T18:00:00.000Z", // Tue 01:00 VN
        repeat_days: [1],
      }),
    ]);
    const lines = vevent(ics, "event-e1@stayon");
    expect(lines).toContain("DTSTART;TZID=Asia/Ho_Chi_Minh:20261207T220000");
    expect(lines).toContain("DTEND;TZID=Asia/Ho_Chi_Minh:20261208T010000");
  });

  it("adds no VTIMEZONE when nothing repeats", () => {
    expect(build([event()])).not.toContain("VTIMEZONE");
  });

  it("writes task deadlines as a moment with 📌, note and reminder", () => {
    const ics = build([], [{ ...task, note: "Gửi chị Lan", remind_before_minutes: 60 }]);
    const lines = vevent(ics, "task-t1@stayon");
    expect(lines).toEqual(
      expect.arrayContaining([
        "SUMMARY:📌 Nộp báo cáo",
        "DTSTART:20261208T100000Z",
        "DESCRIPTION:Hạn chót công việc.\\nGửi chị Lan",
        "TRIGGER:-PT60M",
      ]),
    );
    expect(lines.some((line) => line.startsWith("DTEND"))).toBe(false);
  });

  it("skips tasks without a deadline", () => {
    expect(build([], [{ ...task, due_at: null }])).not.toContain("BEGIN:VEVENT");
  });

  it("gives every export a higher SEQUENCE so a new import updates the old entries", () => {
    const sequence = (now: Date) =>
      Number(
        lines(buildIcs({ events: [event()], tasks: [], timeZone: VN, now }))
          .find((line) => line.startsWith("SEQUENCE:"))
          ?.slice("SEQUENCE:".length),
      );
    expect(sequence(new Date("2026-12-06T00:00:00Z"))).toBeGreaterThan(sequence(NOW));
  });
});
