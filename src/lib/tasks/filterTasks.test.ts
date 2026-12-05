import { describe, expect, it } from "vitest";

import type { Task } from "@/types/task";

import {
  EMPTY_FILTERS,
  type TaskFilters,
  filterTasks,
  isFiltering,
  normalizeText,
} from "./filterTasks";

const VN = "Asia/Ho_Chi_Minh";
const NOW = new Date("2026-11-28T03:00:00.000Z"); // 28/11 10:00 in Vietnam

function task(id: string, overrides: Partial<Task> = {}): Task {
  return {
    id,
    title: id,
    note: null,
    due_at: null,
    status: "todo",
    priority: "medium",
    completed_at: null,
    created_at: "2026-11-20T00:00:00.000Z",
    remind_before_minutes: null,
    repeat: null,
    ...overrides,
  };
}

const filter = (tasks: Task[], filters: Partial<TaskFilters>) =>
  filterTasks(tasks, { ...EMPTY_FILTERS, ...filters }, NOW, VN).map((t) => t.id);

describe("normalizeText", () => {
  it("drops Vietnamese accents and lower-cases", () => {
    expect(normalizeText("Đi chợ mua RAU")).toBe("di cho mua rau");
    expect(normalizeText("Nộp báo cáo tuần")).toBe("nop bao cao tuan");
  });
});

describe("isFiltering", () => {
  it("is false for empty filters and blank search text", () => {
    expect(isFiltering(EMPTY_FILTERS)).toBe(false);
    expect(isFiltering({ ...EMPTY_FILTERS, query: "   " })).toBe(false);
  });

  it("is true when any filter is set", () => {
    expect(isFiltering({ ...EMPTY_FILTERS, query: "a" })).toBe(true);
    expect(isFiltering({ ...EMPTY_FILTERS, priority: "high" })).toBe(true);
    expect(isFiltering({ ...EMPTY_FILTERS, due: "none" })).toBe(true);
  });
});

describe("filterTasks: search", () => {
  const tasks = [
    task("a", { title: "Đi chợ mua rau" }),
    task("b", { title: "Nộp báo cáo", note: "Gửi cho chị Lan" }),
    task("c", { title: "Đọc sách" }),
  ];

  it("matches without accents and ignoring case", () => {
    expect(filter(tasks, { query: "di CHO" })).toEqual(["a"]);
    expect(filter(tasks, { query: "đọc" })).toEqual(["c"]);
  });

  it("searches the note too", () => {
    expect(filter(tasks, { query: "lan" })).toEqual(["b"]);
  });

  it("needs every word, in any order", () => {
    expect(filter(tasks, { query: "rau  cho" })).toEqual(["a"]);
    expect(filter(tasks, { query: "rau sach" })).toEqual([]);
  });

  it("keeps everything for blank text and keeps the order", () => {
    expect(filter(tasks, { query: "  " })).toEqual(["a", "b", "c"]);
    expect(filter(tasks, { query: "c" })).toEqual(["a", "b", "c"]);
  });
});

describe("filterTasks: priority and deadline", () => {
  const tasks = [
    task("overdue", { due_at: "2026-11-27T10:00:00.000Z", priority: "high" }),
    task("doneLate", { due_at: "2026-11-27T10:00:00.000Z", status: "done" }),
    task("earlyToday", { due_at: "2026-11-28T01:00:00.000Z" }), // 08:00 VN today, already passed
    task("lateToday", { due_at: "2026-11-28T16:59:00.000Z", priority: "high" }), // 23:59 VN today
    task("tomorrow", { due_at: "2026-11-28T17:00:00.000Z" }), // 00:00 VN 29/11
    task("day7", { due_at: "2026-12-04T16:00:00.000Z" }), // 23:00 VN 04/12 (6 days ahead)
    task("day8", { due_at: "2026-12-04T17:00:00.000Z" }), // 00:00 VN 05/12
    task("noDue", { priority: "low" }),
  ];

  it("filters by priority", () => {
    expect(filter(tasks, { priority: "high" })).toEqual(["overdue", "lateToday"]);
    expect(filter(tasks, { priority: "low" })).toEqual(["noDue"]);
  });

  it("overdue: open tasks whose deadline has passed", () => {
    expect(filter(tasks, { due: "overdue" })).toEqual(["overdue", "earlyToday"]);
  });

  it("today: deadline on today's date in the user's time zone", () => {
    expect(filter(tasks, { due: "today" })).toEqual(["earlyToday", "lateToday"]);
  });

  it("week: today and the next 6 days", () => {
    expect(filter(tasks, { due: "week" })).toEqual(["earlyToday", "lateToday", "tomorrow", "day7"]);
  });

  it("none: tasks without a deadline", () => {
    expect(filter(tasks, { due: "none" })).toEqual(["noDue"]);
  });

  it("combines filters", () => {
    expect(filter(tasks, { priority: "high", due: "today" })).toEqual(["lateToday"]);
    expect(filter(tasks, { priority: "high", due: "today", query: "zzz" })).toEqual([]);
  });
});
