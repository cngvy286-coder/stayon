import { describe, expect, it } from "vitest";

import {
  POPULAR_TIMEZONES,
  findListedZone,
  formatOffset,
  supportedTimezones,
  timezoneOptions,
} from "./timezones";

/** A January day: no summer time in Europe or the US. */
const WINTER = new Date("2026-01-15T00:00:00Z");
/** A July day: summer time in Europe and the US. */
const SUMMER = new Date("2026-07-15T00:00:00Z");

describe("formatOffset", () => {
  it("formats hours and minutes with a sign", () => {
    expect(formatOffset(420)).toBe("+07:00");
    expect(formatOffset(330)).toBe("+05:30");
    expect(formatOffset(-300)).toBe("-05:00");
    expect(formatOffset(0)).toBe("+00:00");
  });
});

describe("findListedZone", () => {
  it("matches exact names and aliases", () => {
    const listed = ["Asia/Ho_Chi_Minh", "Asia/Tokyo"];
    expect(findListedZone("Asia/Tokyo", listed)).toBe("Asia/Tokyo");
    expect(findListedZone("Asia/Saigon", listed)).toBe("Asia/Ho_Chi_Minh");
    expect(findListedZone("Europe/Berlin", listed)).toBeNull();
    expect(findListedZone("Mars/Olympus", listed)).toBeNull();
  });
});

describe("timezoneOptions", () => {
  it("puts Vietnam first, with its offset", () => {
    const { popular } = timezoneOptions(WINTER, "Asia/Ho_Chi_Minh");
    expect(popular[0]).toEqual({
      value: "Asia/Ho_Chi_Minh",
      label: "(GMT+07:00) Asia/Ho_Chi_Minh",
    });
    expect(popular.map((o) => o.value)).toEqual(POPULAR_TIMEZONES);
  });

  it("shows summer time in the offset", () => {
    const winter = timezoneOptions(WINTER, "UTC").popular.find((o) => o.value === "Europe/London");
    const summer = timezoneOptions(SUMMER, "UTC").popular.find((o) => o.value === "Europe/London");
    expect(winter?.label).toBe("(GMT+00:00) Europe/London");
    expect(summer?.label).toBe("(GMT+01:00) Europe/London");
  });

  it("lists the rest by offset then name, without repeating popular ones", () => {
    const { others } = timezoneOptions(WINTER, "UTC", [
      "Asia/Tokyo",
      "Asia/Kolkata",
      "America/Chicago",
      "Asia/Jayapura",
    ]);
    expect(others.map((o) => o.value)).toEqual([
      "America/Chicago",
      "Asia/Kolkata",
      "Asia/Jayapura",
    ]);
    expect(others[1].label).toBe("(GMT+05:30) Asia/Kolkata");
  });

  it("keeps the user's current timezone even if the list lacks it", () => {
    const { others } = timezoneOptions(WINTER, "Asia/Saigon", []);
    expect(others.map((o) => o.value)).toEqual(["Asia/Saigon"]);
  });

  it("knows the runtime's timezones", () => {
    expect(supportedTimezones().length).toBeGreaterThan(300);
  });

  it("lists Vietnam once, even when the runtime calls it Asia/Saigon", () => {
    const { popular, others } = timezoneOptions(WINTER, "Asia/Ho_Chi_Minh", [
      "Asia/Saigon",
      "Asia/Kolkata",
    ]);
    const vietnam = [...popular, ...others].filter((o) => o.label.startsWith("(GMT+07:00) Asia/"));
    expect(vietnam.map((o) => o.value)).toEqual(["Asia/Ho_Chi_Minh", "Asia/Bangkok"]);
  });
});
