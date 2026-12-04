import { describe, expect, it } from "vitest";

import type { CalendarEvent } from "@/types/event";
import type { Task } from "@/types/task";

import { dueReminders } from "./due";

const VN = "Asia/Ho_Chi_Minh";
const vn = (local: string) => new Date(`${local}:00+07:00`).toISOString();

const event = (overrides: Partial<CalendarEvent>): CalendarEvent => ({
  id: "e1",
  title: "Toán cao cấp",
  note: null,
  start_at: vn("2026-12-03T13:00"),
  end_at: vn("2026-12-03T15:00"),
  color: "teal",
  repeat_days: null,
  repeat_until: null,
  remind_before_minutes: 15,
  ...overrides,
});

const task = (overrides: Partial<Task>): Task => ({
  id: "t1",
  title: "Nộp báo cáo",
  note: null,
  due_at: vn("2026-12-03T17:00"),
  status: "todo",
  priority: "high",
  completed_at: null,
  created_at: vn("2026-12-01T08:00"),
  remind_before_minutes: 60,
  repeat: null,
  ...overrides,
});

describe("dueReminders", () => {
  it("returns an event reminder once its time has come", () => {
    const at = new Date(vn("2026-12-03T12:45"));
    expect(dueReminders([event({})], [], at, VN)).toEqual([
      expect.objectContaining({
        id: `event:e1:${vn("2026-12-03T12:45")}`,
        title: "Sắp đến: Toán cao cấp",
        href: "/schedule?week=2026-12-03",
      }),
    ]);
  });

  it("skips reminders that are not due yet", () => {
    const at = new Date(vn("2026-12-03T12:44"));
    expect(dueReminders([event({})], [task({})], at, VN)).toEqual([]);
  });

  it("still sends a reminder missed by up to 10 minutes, not later", () => {
    expect(dueReminders([event({})], [], new Date(vn("2026-12-03T12:55")), VN)).toHaveLength(1);
    expect(dueReminders([event({})], [], new Date(vn("2026-12-03T12:56")), VN)).toEqual([]);
  });

  it("reminds before a task deadline but not for done tasks", () => {
    const at = new Date(vn("2026-12-03T16:00"));
    expect(dueReminders([], [task({})], at, VN).map((r) => r.id)).toEqual([
      `task:t1:${vn("2026-12-03T16:00")}`,
    ]);
    expect(dueReminders([], [task({ status: "done" })], at, VN)).toEqual([]);
  });

  it("reminds for today's occurrence of a weekly event", () => {
    // Series started Monday 30/11; 03/12/2026 is a Thursday (ISO 4).
    const weekly = event({
      start_at: vn("2026-11-26T13:00"),
      end_at: vn("2026-11-26T15:00"),
      repeat_days: [4],
    });
    const at = new Date(vn("2026-12-03T12:45"));
    expect(dueReminders([weekly], [], at, VN).map((r) => r.id)).toEqual([
      `event:e1:${vn("2026-12-03T12:45")}`,
    ]);
  });

  it("finds a Monday-morning occurrence reminded 1 day before, on Sunday", () => {
    const weekly = event({
      start_at: vn("2026-11-30T08:00"),
      end_at: vn("2026-11-30T09:00"),
      repeat_days: [1],
      remind_before_minutes: 1440,
    });
    // Sunday 06/12 08:00 → reminder for Monday 07/12 (next week).
    const at = new Date(vn("2026-12-06T08:00"));
    expect(dueReminders([weekly], [], at, VN).map((r) => r.id)).toEqual([
      `event:e1:${vn("2026-12-06T08:00")}`,
    ]);
  });
});
