import { describe, expect, it } from "vitest";

import type { CustomReminder } from "@/types/reminder";

import { dayLabel, defaultReminderSlot, groupUpcoming, toCustomReminderView } from "./page";
import type { Reminder } from "./schedule";

const VN = "Asia/Ho_Chi_Minh";
const iso = (local: string) => new Date(`${local}:00+07:00`).toISOString();
// Wednesday 09/12/2026, 16:00 in Vietnam.
const NOW = new Date(iso("2026-12-09T16:00"));

const reminder = (id: string, local: string, source: Reminder["source"] = "custom"): Reminder => ({
  id,
  fireAt: iso(local),
  title: id,
  body: "",
  href: "/reminders",
  source,
});

describe("dayLabel", () => {
  it("names today and tomorrow, then the full date", () => {
    expect(dayLabel("2026-12-09", "2026-12-09")).toBe("Hôm nay");
    expect(dayLabel("2026-12-10", "2026-12-09")).toBe("Ngày mai");
    expect(dayLabel("2026-12-11", "2026-12-09")).toBe("Thứ Sáu, 11/12/2026");
  });
});

describe("groupUpcoming", () => {
  it("groups by local day with local times and drops ones already passed", () => {
    const days = groupUpcoming(
      [
        reminder("passed", "2026-12-09T15:55"),
        reminder("a", "2026-12-09T20:00", "event"),
        reminder("b", "2026-12-10T00:30", "task"),
        reminder("c", "2026-12-10T07:00"),
      ],
      NOW,
      VN,
    );

    expect(
      days.map((day) => [day.label, day.items.map((item) => `${item.time} ${item.id}`)]),
    ).toEqual([
      ["Hôm nay", ["20:00 a"]],
      ["Ngày mai", ["00:30 b", "07:00 c"]],
    ]);
  });
});

describe("toCustomReminderView", () => {
  const custom = (overrides: Partial<CustomReminder>): CustomReminder => ({
    id: "r1",
    title: "Uống nước",
    note: null,
    remind_at: iso("2026-12-01T15:00"),
    repeat: "daily",
    created_at: iso("2026-12-01T08:00"),
    ...overrides,
  });

  it("describes a repeating reminder and when it fires next", () => {
    expect(toCustomReminderView(custom({}), NOW, VN)).toMatchObject({
      date: "2026-12-01",
      time: "15:00",
      repeat: "daily",
      schedule: "15:00 · Hằng ngày",
      next: "Lần tới: Ngày mai 15:00",
      past: false,
    });
  });

  it("marks a one-off reminder that has passed", () => {
    expect(toCustomReminderView(custom({ repeat: null }), NOW, VN)).toMatchObject({
      repeat: "",
      schedule: "15:00, Thứ Ba, 01/12/2026",
      next: null,
      past: true,
    });
  });

  it("keeps a future one-off reminder active", () => {
    const later = custom({ repeat: null, remind_at: iso("2026-12-12T20:00") });
    expect(toCustomReminderView(later, NOW, VN)).toMatchObject({ past: false, next: null });
  });
});

describe("defaultReminderSlot", () => {
  it("is the next full hour, in local time", () => {
    expect(defaultReminderSlot(new Date(iso("2026-12-09T16:20")), VN)).toEqual({
      date: "2026-12-09",
      time: "17:00",
    });
    expect(defaultReminderSlot(new Date(iso("2026-12-09T23:40")), VN)).toEqual({
      date: "2026-12-10",
      time: "00:00",
    });
  });
});
