import { describe, expect, it } from "vitest";

import { customOccurrences, nextOccurrence } from "./custom";

const VN = "Asia/Ho_Chi_Minh";
const vn = (local: string) => new Date(`${local}:00+07:00`);
const iso = (local: string) => vn(local).toISOString();
const list = (dates: Date[]) => dates.map((date) => date.toISOString());

describe("customOccurrences", () => {
  it("returns a one-off reminder only inside the range", () => {
    const once = { remind_at: iso("2026-12-09T15:00"), repeat: null };
    expect(
      list(customOccurrences(once, vn("2026-12-09T00:00"), vn("2026-12-10T00:00"), VN)),
    ).toEqual([iso("2026-12-09T15:00")]);
    expect(customOccurrences(once, vn("2026-12-09T15:01"), vn("2026-12-10T00:00"), VN)).toEqual([]);
  });

  it("repeats daily at the same local time, from the first day on", () => {
    const daily = { remind_at: iso("2026-12-09T15:00"), repeat: "daily" as const };
    expect(
      list(customOccurrences(daily, vn("2026-12-08T00:00"), vn("2026-12-11T23:59"), VN)),
    ).toEqual([iso("2026-12-09T15:00"), iso("2026-12-10T15:00"), iso("2026-12-11T15:00")]);
  });

  it("repeats on weekdays only (Monday to Friday)", () => {
    // 2026-12-11 is a Friday.
    const weekdays = { remind_at: iso("2026-12-11T07:30"), repeat: "weekdays" as const };
    expect(
      list(customOccurrences(weekdays, vn("2026-12-11T00:00"), vn("2026-12-15T23:59"), VN)),
    ).toEqual([iso("2026-12-11T07:30"), iso("2026-12-14T07:30"), iso("2026-12-15T07:30")]);
  });

  it("repeats weekly on the first day's weekday", () => {
    // Saturday 12/12, 20:00.
    const weekly = { remind_at: iso("2026-12-12T20:00"), repeat: "weekly" as const };
    expect(
      list(customOccurrences(weekly, vn("2026-12-09T00:00"), vn("2026-12-27T00:00"), VN)),
    ).toEqual([iso("2026-12-12T20:00"), iso("2026-12-19T20:00"), iso("2026-12-26T20:00")]);
  });

  it("keeps the local time in another timezone, across a DST change", () => {
    // New York leaves daylight time on 1/11/2026: 09:00 local stays 09:00.
    const ny = "America/New_York";
    const daily = { remind_at: "2026-10-31T13:00:00.000Z", repeat: "daily" as const };
    expect(
      list(
        customOccurrences(
          daily,
          new Date("2026-10-31T00:00:00Z"),
          new Date("2026-11-02T00:00:00Z"),
          ny,
        ),
      ),
    ).toEqual(["2026-10-31T13:00:00.000Z", "2026-11-01T14:00:00.000Z"]);
  });

  it("returns nothing for a bad date or an empty range", () => {
    const bad = { remind_at: "not a date", repeat: "daily" as const };
    expect(customOccurrences(bad, vn("2026-12-09T00:00"), vn("2026-12-10T00:00"), VN)).toEqual([]);
    const daily = { remind_at: iso("2026-12-09T15:00"), repeat: "daily" as const };
    expect(customOccurrences(daily, vn("2026-12-10T00:00"), vn("2026-12-09T00:00"), VN)).toEqual(
      [],
    );
  });
});

describe("nextOccurrence", () => {
  const now = vn("2026-12-09T16:00");

  it("is the first time when it is still ahead", () => {
    const later = { remind_at: iso("2026-12-20T08:00"), repeat: "weekly" as const };
    expect(nextOccurrence(later, now, VN)?.toISOString()).toBe(iso("2026-12-20T08:00"));
  });

  it("is null for a one-off reminder that has passed", () => {
    expect(
      nextOccurrence({ remind_at: iso("2026-12-09T15:00"), repeat: null }, now, VN),
    ).toBeNull();
  });

  it("is the next repeat after now", () => {
    const daily = { remind_at: iso("2026-12-01T15:00"), repeat: "daily" as const };
    expect(nextOccurrence(daily, now, VN)?.toISOString()).toBe(iso("2026-12-10T15:00"));
    const weekly = { remind_at: iso("2026-12-02T15:00"), repeat: "weekly" as const }; // Wednesday
    expect(nextOccurrence(weekly, now, VN)?.toISOString()).toBe(iso("2026-12-16T15:00"));
  });
});
