import { describe, expect, it } from "vitest";

import { crossesMidnight, formatDays, formatTime, isRuleActive, normalizeDomain } from "./rules";

const VN = "Asia/Ho_Chi_Minh";
/** A Vietnam local time as a Date. 2026-11-23 is a Monday. */
const vn = (local: string) => new Date(`${local}:00+07:00`);

describe("normalizeDomain", () => {
  it.each([
    ["facebook.com", "facebook.com"],
    ["  Facebook.COM  ", "facebook.com"],
    ["https://www.facebook.com/home?ref=1", "facebook.com"],
    ["http://m.facebook.com:8080/", "m.facebook.com"],
    ["www.youtube.com", "youtube.com"],
    ["youtube.com/watch?v=abc", "youtube.com"],
    ["tiktok.com.", "tiktok.com"],
    ["báo.vn", "xn--bo-mia.vn"],
  ])("normalises %s -> %s", (input, expected) => {
    expect(normalizeDomain(input)).toBe(expected);
  });

  it.each(["", "facebook", "http://", "face book.com", "-bad.com", "localhost", "a..com"])(
    "rejects %s",
    (input) => {
      expect(normalizeDomain(input)).toBeNull();
    },
  );
});

describe("isRuleActive", () => {
  const weekdays = { days_of_week: [1, 2, 3, 4, 5], enabled: true };
  const morning = { ...weekdays, start_time: "08:00:00", end_time: "11:30:00" };

  it("is active inside the window on a chosen day", () => {
    expect(isRuleActive(morning, vn("2026-11-23T08:00"), VN)).toBe(true);
    expect(isRuleActive(morning, vn("2026-11-23T11:29"), VN)).toBe(true);
  });

  it("is inactive outside the window or on other days", () => {
    expect(isRuleActive(morning, vn("2026-11-23T07:59"), VN)).toBe(false);
    expect(isRuleActive(morning, vn("2026-11-23T11:30"), VN)).toBe(false); // end is exclusive
    expect(isRuleActive(morning, vn("2026-11-28T09:00"), VN)).toBe(false); // Saturday
  });

  it("is inactive when the rule is turned off", () => {
    expect(isRuleActive({ ...morning, enabled: false }, vn("2026-11-23T09:00"), VN)).toBe(false);
  });

  it("handles a window that crosses midnight on both sides", () => {
    // Monday only, 22:00 → 01:00.
    const night = { days_of_week: [1], enabled: true, start_time: "22:00", end_time: "01:00" };
    expect(isRuleActive(night, vn("2026-11-23T21:59"), VN)).toBe(false);
    expect(isRuleActive(night, vn("2026-11-23T23:30"), VN)).toBe(true); // Monday night
    expect(isRuleActive(night, vn("2026-11-24T00:30"), VN)).toBe(true); // Tuesday early morning
    expect(isRuleActive(night, vn("2026-11-24T01:00"), VN)).toBe(false);
    expect(isRuleActive(night, vn("2026-11-24T23:30"), VN)).toBe(false); // Tuesday isn't chosen
  });

  it("treats Sunday night as running into Monday morning", () => {
    const sunday = { days_of_week: [7], enabled: true, start_time: "23:00", end_time: "02:00" };
    expect(isRuleActive(sunday, vn("2026-11-30T01:00"), VN)).toBe(true); // Monday 01:00
  });

  it("uses the user's timezone, not UTC", () => {
    // 01:30 UTC on Monday is 08:30 in Vietnam.
    expect(isRuleActive(morning, new Date("2026-11-23T01:30:00Z"), VN)).toBe(true);
  });
});

describe("formatDays", () => {
  it.each([
    [[1, 2, 3, 4, 5, 6, 7], "Mỗi ngày"],
    [[1, 2, 3, 4, 5], "T2–T6"],
    [[5, 1, 3, 2, 4], "T2–T6"],
    [[6, 7], "T7, CN"],
    [[1, 3, 5], "T2, T4, T6"],
    [[1, 2, 3, 6], "T2–T4, T7"],
    [[2, 2, 4], "T3, T5"],
  ])("formats %j as %s", (days, expected) => {
    expect(formatDays(days)).toBe(expected);
  });
});

describe("time helpers", () => {
  it("formats Postgres time and detects overnight windows", () => {
    expect(formatTime("08:00:00")).toBe("08:00");
    expect(crossesMidnight({ start_time: "22:00:00", end_time: "01:00:00" })).toBe(true);
    expect(crossesMidnight({ start_time: "08:00:00", end_time: "11:30:00" })).toBe(false);
  });
});
