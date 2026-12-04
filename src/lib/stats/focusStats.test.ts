import { describe, expect, it } from "vitest";

import { buildFocusStats, formatDuration } from "./focusStats";

const VN = "Asia/Ho_Chi_Minh";
const vn = (local: string) => new Date(`${local}:00+07:00`).toISOString();
// Friday 04/12/2026, 10:00 in Vietnam. This week: Mon 30/11 – Sun 06/12.
const NOW = new Date(vn("2026-12-04T10:00"));
const session = (local: string, minutes = 25) => ({ minutes, ended_at: vn(local) });

describe("buildFocusStats", () => {
  it("is all zero without sessions", () => {
    const stats = buildFocusStats([], NOW, VN);
    expect(stats).toMatchObject({ today: 0, thisWeek: 0, lastWeek: 0, total: 0 });
    expect(stats.days).toHaveLength(7);
    expect(stats.weeks).toHaveLength(8);
    expect(stats.days.every((day) => day.count === 0)).toBe(true);
  });

  it("adds minutes per local day and week", () => {
    const stats = buildFocusStats(
      [
        session("2026-12-04T08:00", 25),
        session("2026-12-04T09:30", 50),
        // 00:30 on 04/12 in Vietnam is still 03/12 in UTC: must count as today.
        session("2026-12-04T00:30", 15),
        session("2026-12-01T20:00", 30),
        session("2026-11-24T20:00", 45), // last week
      ],
      NOW,
      VN,
    );
    expect(stats.today).toBe(90);
    expect(stats.thisWeek).toBe(120);
    expect(stats.lastWeek).toBe(45);
    expect(stats.total).toBe(165);
    expect(stats.days.at(-1)).toMatchObject({ isToday: true, count: 90 });
    expect(stats.weeks.at(-1)).toMatchObject({ isCurrent: true, count: 120 });
    expect(stats.weeks.at(-2)?.count).toBe(45);
  });

  it("ignores sessions outside the 8-week window", () => {
    const stats = buildFocusStats(
      [session("2026-10-01T08:00"), session("2026-12-05T08:00")],
      NOW,
      VN,
    );
    expect(stats.total).toBe(0);
  });
});

describe("formatDuration", () => {
  it.each([
    [0, "0 phút"],
    [45, "45 phút"],
    [60, "1 giờ"],
    [85, "1 giờ 25 phút"],
    [200, "3 giờ 20 phút"],
  ])("%i → %s", (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text);
  });
});
