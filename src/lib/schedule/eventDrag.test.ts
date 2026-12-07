import { describe, expect, it } from "vitest";

import type { CalendarEvent } from "@/types/event";

import { applyMove, dragSlot, pixelsToMinutes, slotChanged, snapMinutes } from "./eventDrag";
import type { DaySegment, WeekDay } from "./weekLayout";

const grid = { startHour: 7, endHour: 22 };
const from = { day: "2026-11-30", startMin: 8 * 60, endMin: 9 * 60 + 30 };

describe("snapMinutes / pixelsToMinutes", () => {
  it("rounds to the nearest 15 minutes", () => {
    expect(snapMinutes(487)).toBe(480);
    expect(snapMinutes(488)).toBe(495);
    expect(snapMinutes(-8)).toBe(-15);
  });

  it("turns pixels into minutes of the grid", () => {
    expect(pixelsToMinutes(48, 720, 900)).toBe(60);
    expect(pixelsToMinutes(-24, 720, 900)).toBe(-30);
    expect(pixelsToMinutes(10, 0, 900)).toBe(0);
  });
});

describe("dragSlot", () => {
  it("moves an event, keeping its length and snapping its start", () => {
    expect(dragSlot("move", from, "2026-12-02", 77, grid)).toEqual({
      day: "2026-12-02",
      startMin: 555, // 09:15
      endMin: 645,
    });
  });

  it("keeps a moved event inside the grid's hours", () => {
    expect(dragSlot("move", from, from.day, -600, grid)).toMatchObject({
      startMin: 420,
      endMin: 510,
    });
    expect(dragSlot("move", from, from.day, 900, grid)).toMatchObject({
      startMin: 22 * 60 - 90,
      endMin: 22 * 60,
    });
    // A grid that runs to midnight: the event ends at 23:59 at the latest.
    expect(dragSlot("move", from, from.day, 900, { startHour: 0, endHour: 24 })).toMatchObject({
      endMin: 1439,
    });
  });

  it("resizes only the end, snapping it and keeping at least 15 minutes", () => {
    expect(dragSlot("resize", from, "2026-12-02", 31, grid)).toEqual({
      day: from.day,
      startMin: 480,
      endMin: 600,
    });
    expect(dragSlot("resize", from, from.day, -300, grid)).toMatchObject({ endMin: 495 });
    expect(dragSlot("resize", from, from.day, 1000, grid)).toMatchObject({ endMin: 22 * 60 });
  });

  it("tells whether a slot changed", () => {
    expect(slotChanged(from, { ...from })).toBe(false);
    expect(slotChanged(from, { ...from, day: "2026-12-01" })).toBe(true);
    expect(slotChanged(from, { ...from, endMin: 600 })).toBe(true);
  });
});

function segment(id: string, startMin: number, endMin: number): DaySegment {
  const event = { id, title: id, repeat_days: null } as CalendarEvent;
  return {
    event,
    startMin,
    endMin,
    lane: 0,
    lanes: 1,
    continuesBefore: false,
    continuesAfter: false,
  };
}

describe("applyMove", () => {
  const days: WeekDay[] = [
    { key: "2026-11-30", segments: [segment("a", 480, 570), segment("b", 600, 660)] },
    { key: "2026-12-01", segments: [segment("c", 480, 540)] },
  ];

  it("moves a one-off event to another day and lays out the overlap", () => {
    const next = applyMove(days, {
      id: "a",
      repeating: false,
      slot: { day: "2026-12-01", startMin: 510, endMin: 600 },
    });

    expect(next[0].segments.map((s) => s.event.id)).toEqual(["b"]);
    const moved = next[1].segments.find((s) => s.event.id === "a");
    expect(moved).toMatchObject({ startMin: 510, endMin: 600, lanes: 2 });
  });

  it("gives every occurrence of a repeating event the new times on its own day", () => {
    const repeating: WeekDay[] = [
      { key: "2026-11-30", segments: [segment("r", 480, 540)] },
      { key: "2026-12-01", segments: [] },
      { key: "2026-12-02", segments: [segment("r", 480, 540)] },
    ];
    const next = applyMove(repeating, {
      id: "r",
      repeating: true,
      slot: { day: "2026-11-30", startMin: 600, endMin: 660 },
    });

    expect(next[0].segments[0]).toMatchObject({ startMin: 600, endMin: 660 });
    expect(next[1].segments).toEqual([]);
    expect(next[2].segments[0]).toMatchObject({ startMin: 600, endMin: 660 });
  });

  it("leaves the layout alone for an unknown event", () => {
    const move = {
      id: "zz",
      repeating: false,
      slot: { day: "2026-11-30", startMin: 0, endMin: 15 },
    };
    expect(applyMove(days, move)).toBe(days);
  });
});
