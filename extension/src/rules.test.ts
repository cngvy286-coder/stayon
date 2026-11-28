import { describe, expect, it } from "vitest";

import {
  activeBlocks,
  blockedPagePath,
  buildDynamicRules,
  matchesDomain,
  type SyncedRule,
} from "./rules";

const VN = "Asia/Ho_Chi_Minh";
/** A Vietnam local time. 2026-11-23 is a Monday. */
const vn = (local: string) => new Date(`${local}:00+07:00`);

const rule = (overrides: Partial<SyncedRule> = {}): SyncedRule => ({
  domain: "facebook.com",
  days_of_week: [1, 2, 3, 4, 5],
  start_time: "08:00:00",
  end_time: "11:30:00",
  enabled: true,
  ...overrides,
});

describe("activeBlocks", () => {
  it("lists domains whose rule is active now, with the end time", () => {
    expect(activeBlocks([rule()], vn("2026-11-23T09:00"), VN)).toEqual([
      { domain: "facebook.com", until: "11:30" },
    ]);
  });

  it("skips rules outside their window, on other days or turned off", () => {
    expect(activeBlocks([rule()], vn("2026-11-23T12:00"), VN)).toEqual([]);
    expect(activeBlocks([rule()], vn("2026-11-28T09:00"), VN)).toEqual([]); // Saturday
    expect(activeBlocks([rule({ enabled: false })], vn("2026-11-23T09:00"), VN)).toEqual([]);
  });

  it("keeps the latest end time when several rules cover one domain", () => {
    const blocks = activeBlocks(
      [rule({ end_time: "10:00:00" }), rule({ start_time: "08:30:00", end_time: "12:00:00" })],
      vn("2026-11-23T09:00"),
      VN,
    );
    expect(blocks).toEqual([{ domain: "facebook.com", until: "12:00" }]);
  });

  it("treats an overnight window ending tomorrow as later than one ending today", () => {
    const blocks = activeBlocks(
      [
        rule({ domain: "youtube.com", days_of_week: [1], start_time: "20:00", end_time: "23:00" }),
        rule({ domain: "youtube.com", days_of_week: [1], start_time: "22:00", end_time: "01:00" }),
      ],
      vn("2026-11-23T22:30"),
      VN,
    );
    expect(blocks).toEqual([{ domain: "youtube.com", until: "01:00" }]);
  });

  it("blocks after midnight for an overnight window that started yesterday", () => {
    const night = rule({
      domain: "tiktok.com",
      days_of_week: [1],
      start_time: "22:00",
      end_time: "01:00",
    });
    expect(activeBlocks([night], vn("2026-11-24T00:30"), VN)).toEqual([
      { domain: "tiktok.com", until: "01:00" },
    ]);
  });

  it("sorts domains so rule ids stay stable", () => {
    const blocks = activeBlocks(
      [rule({ domain: "youtube.com" }), rule({ domain: "facebook.com" })],
      vn("2026-11-23T09:00"),
      VN,
    );
    expect(blocks.map((b) => b.domain)).toEqual(["facebook.com", "youtube.com"]);
  });
});

describe("buildDynamicRules", () => {
  it("redirects main-frame requests for each domain to the blocked page", () => {
    expect(buildDynamicRules([{ domain: "facebook.com", until: "11:30" }])).toEqual([
      {
        id: 1,
        priority: 1,
        action: {
          type: "redirect",
          redirect: { extensionPath: "/blocked.html?domain=facebook.com&until=11%3A30" },
        },
        condition: { requestDomains: ["facebook.com"], resourceTypes: ["main_frame"] },
      },
    ]);
  });

  it("numbers rules from 1", () => {
    const rules = buildDynamicRules([
      { domain: "a.com", until: "10:00" },
      { domain: "b.com", until: "10:00" },
    ]);
    expect(rules.map((r) => r.id)).toEqual([1, 2]);
  });

  it("returns no rules when nothing is blocked", () => {
    expect(buildDynamicRules([])).toEqual([]);
  });
});

describe("helpers", () => {
  it("builds the blocked page path", () => {
    expect(blockedPagePath({ domain: "youtube.com", until: "01:00" })).toBe(
      "/blocked.html?domain=youtube.com&until=01%3A00",
    );
  });

  it("matches a domain and its subdomains only", () => {
    expect(matchesDomain("facebook.com", "facebook.com")).toBe(true);
    expect(matchesDomain("m.facebook.com", "facebook.com")).toBe(true);
    expect(matchesDomain("WWW.Facebook.com.", "facebook.com")).toBe(true);
    expect(matchesDomain("notfacebook.com", "facebook.com")).toBe(false);
    expect(matchesDomain("facebook.com.evil.io", "facebook.com")).toBe(false);
  });
});
