import { describe, expect, it } from "vitest";

import { type StatsTask, buildTaskStats, statsStartKey } from "./taskStats";

const VN = "Asia/Ho_Chi_Minh";
const vn = (local: string) => new Date(`${local}:00+07:00`).toISOString();
/** Friday 04/12/2026, 10:00 in Vietnam. This week starts Monday 30/11. */
const NOW = new Date(vn("2026-12-04T10:00"));

const done = (completedLocal: string, extra: Partial<StatsTask> = {}): StatsTask => ({
  status: "done",
  priority: "medium",
  due_at: null,
  completed_at: vn(completedLocal),
  ...extra,
});
const open = (extra: Partial<StatsTask> = {}): StatsTask => ({
  status: "todo",
  priority: "medium",
  due_at: null,
  completed_at: null,
  ...extra,
});

describe("statsStartKey", () => {
  it("starts on the Monday 7 weeks before this week", () => {
    expect(statsStartKey("2026-12-04")).toBe("2026-10-12");
  });
});

describe("buildTaskStats", () => {
  it("is empty when nothing was done", () => {
    const stats = buildTaskStats([], NOW, VN);
    expect(stats).toMatchObject({
      todayKey: "2026-12-04",
      thisWeek: 0,
      lastWeek: 0,
      onTime: { onTime: 0, total: 0, percent: null },
      streak: 0,
      streakCapped: false,
      overdue: 0,
      totalDone: 0,
      priority: { high: 0, medium: 0, low: 0 },
    });
    expect(stats.days).toHaveLength(7);
    expect(stats.weeks).toHaveLength(8);
  });

  it("counts the last 7 days by local date, today last", () => {
    const stats = buildTaskStats(
      [
        done("2026-12-04T08:00"),
        done("2026-12-04T09:00"),
        // 23:30 and 00:30 in Vietnam fall on different days even though UTC says otherwise.
        done("2026-12-02T23:30"),
        done("2026-12-03T00:30"),
        done("2026-11-27T12:00"), // 8 days ago: outside the 7-day chart
      ],
      NOW,
      VN,
    );
    expect(stats.days.map((d) => [d.key, d.label, d.count])).toEqual([
      ["2026-11-28", "T7", 0],
      ["2026-11-29", "CN", 0],
      ["2026-11-30", "T2", 0],
      ["2026-12-01", "T3", 0],
      ["2026-12-02", "T4", 1],
      ["2026-12-03", "T5", 1],
      ["2026-12-04", "T6", 2],
    ]);
    expect(stats.days.at(-1)?.isToday).toBe(true);
  });

  it("counts weeks (Mon–Sun) and compares with last week", () => {
    const stats = buildTaskStats(
      [
        done("2026-11-30T08:00"),
        done("2026-12-04T08:00"),
        done("2026-11-29T22:00"), // Sunday: last week
        done("2026-11-23T07:00"),
        done("2026-11-24T07:00"),
        done("2026-11-25T07:00"),
        done("2026-10-12T07:00"), // first day of the 8-week window
        done("2026-10-11T23:00"), // just before it: ignored
      ],
      NOW,
      VN,
    );
    expect(stats.thisWeek).toBe(2);
    expect(stats.lastWeek).toBe(4);
    expect(stats.weeks.map((w) => [w.start, w.count])).toEqual([
      ["2026-10-12", 1],
      ["2026-10-19", 0],
      ["2026-10-26", 0],
      ["2026-11-02", 0],
      ["2026-11-09", 0],
      ["2026-11-16", 0],
      ["2026-11-23", 4],
      ["2026-11-30", 2],
    ]);
    expect(stats.weeks.at(-1)).toMatchObject({ label: "30/11", isCurrent: true });
    expect(stats.totalDone).toBe(7);
  });

  it("measures on-time completion over 30 days, deadline tasks only", () => {
    const stats = buildTaskStats(
      [
        done("2026-12-01T10:00", { due_at: vn("2026-12-01T10:00") }), // exactly on time
        done("2026-12-02T10:00", { due_at: vn("2026-12-03T10:00") }), // early
        done("2026-12-03T10:01", { due_at: vn("2026-12-03T10:00") }), // a minute late
        done("2026-12-03T11:00"), // no deadline: not counted
        done("2026-11-01T10:00", { due_at: vn("2026-10-30T10:00") }), // older than 30 days
      ],
      NOW,
      VN,
    );
    expect(stats.onTime).toEqual({ onTime: 2, total: 3, percent: 67 });
  });

  it("counts a streak up to today, or up to yesterday when today has nothing yet", () => {
    const upToToday = buildTaskStats(
      [done("2026-12-04T08:00"), done("2026-12-03T08:00"), done("2026-12-02T08:00")],
      NOW,
      VN,
    );
    expect(upToToday.streak).toBe(3);

    const upToYesterday = buildTaskStats(
      [done("2026-12-03T08:00"), done("2026-12-02T08:00"), done("2026-11-30T08:00")],
      NOW,
      VN,
    );
    expect(upToYesterday.streak).toBe(2);

    const broken = buildTaskStats([done("2026-12-02T08:00")], NOW, VN);
    expect(broken.streak).toBe(0);
  });

  it("marks a streak that reaches the start of the data as possibly longer", () => {
    const everyDay: StatsTask[] = [];
    for (
      let day = new Date("2026-10-12T01:00:00Z");
      day <= NOW;
      day = new Date(day.getTime() + 864e5)
    ) {
      everyDay.push({
        status: "done",
        priority: "low",
        due_at: null,
        completed_at: day.toISOString(),
      });
    }
    const stats = buildTaskStats(everyDay, NOW, VN);
    expect(stats.streak).toBe(54);
    expect(stats.streakCapped).toBe(true);
  });

  it("counts open tasks past their deadline as overdue", () => {
    const stats = buildTaskStats(
      [
        open({ due_at: vn("2026-12-04T09:59") }),
        open({ status: "doing", due_at: vn("2026-12-01T09:00") }),
        open({ due_at: vn("2026-12-04T10:30") }), // later today: not yet
        open(), // no deadline
        done("2026-12-04T08:00", { due_at: vn("2026-12-01T09:00") }), // done late: not overdue
      ],
      NOW,
      VN,
    );
    expect(stats.overdue).toBe(2);
  });

  it("splits the last 30 days by priority", () => {
    const stats = buildTaskStats(
      [
        done("2026-12-04T08:00", { priority: "high" }),
        done("2026-12-01T08:00", { priority: "high" }),
        done("2026-11-20T08:00", { priority: "low" }),
        done("2026-10-20T08:00", { priority: "medium" }), // older than 30 days
      ],
      NOW,
      VN,
    );
    expect(stats.priority).toEqual({ high: 2, medium: 0, low: 1 });
  });

  it("ignores done tasks without a completion time", () => {
    const stats = buildTaskStats([{ ...done("2026-12-04T08:00"), completed_at: null }], NOW, VN);
    expect(stats.totalDone).toBe(0);
  });
});
