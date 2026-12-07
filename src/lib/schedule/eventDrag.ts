import { assignLanes, type WeekDay, type WeekLayout } from "@/lib/schedule/weekLayout";

/** Dragged times snap to this many minutes. */
export const SNAP_MINUTES = 15;
/** The shortest event a drag can make. */
export const MIN_DURATION = 15;
/** Events end on the same day: 23:59 at the latest (the form cannot hold 24:00). */
export const LAST_MINUTE = 24 * 60 - 1;
/** The pointer must move this far (px) before a press becomes a drag; less is a click. */
export const DRAG_THRESHOLD_PX = 4;

export type DragMode = "move" | "resize";

/** Where an event would land: a day of the week and minutes since local midnight. */
export type EventSlot = { day: string; startMin: number; endMin: number };

/** Round to the nearest multiple of `step`. */
export function snapMinutes(minutes: number, step = SNAP_MINUTES): number {
  return Math.round(minutes / step) * step;
}

/** Turn a vertical pointer movement (px) into minutes on a grid column `columnPx` tall. */
export function pixelsToMinutes(deltaPx: number, columnPx: number, totalMinutes: number): number {
  if (columnPx <= 0) return 0;
  return (deltaPx / columnPx) * totalMinutes;
}

/**
 * The slot an event lands in after a drag of `deltaMin` minutes.
 * - "move": the event keeps its length; its start snaps to 15 minutes and it stays inside the
 *   grid's hours (and on one day).
 * - "resize": only the end moves; it snaps to 15 minutes and keeps at least 15 minutes.
 */
export function dragSlot(
  mode: DragMode,
  from: EventSlot,
  day: string,
  deltaMin: number,
  grid: Pick<WeekLayout, "startHour" | "endHour">,
): EventSlot {
  const gridStart = grid.startHour * 60;
  const gridEnd = Math.min(grid.endHour * 60, LAST_MINUTE);

  if (mode === "resize") {
    const minEnd = Math.min(from.startMin + MIN_DURATION, LAST_MINUTE);
    const endMin = Math.min(Math.max(snapMinutes(from.endMin + deltaMin), minEnd), gridEnd);
    return { day: from.day, startMin: from.startMin, endMin: Math.max(endMin, minEnd) };
  }

  const duration = from.endMin - from.startMin;
  const latestStart = Math.max(gridStart, gridEnd - duration);
  const startMin = Math.min(
    Math.max(snapMinutes(from.startMin + deltaMin), gridStart),
    latestStart,
  );
  return { day, startMin, endMin: Math.min(startMin + duration, LAST_MINUTE) };
}

/** Whether a slot differs from where the event already is. */
export function slotChanged(a: EventSlot, b: EventSlot): boolean {
  return a.day !== b.day || a.startMin !== b.startMin || a.endMin !== b.endMin;
}

/** A saved-but-not-yet-confirmed move, shown at once (optimistic update). */
export type PendingMove = { id: string; repeating: boolean; slot: EventSlot };

/**
 * The week layout with a move applied. A one-off event moves to the new day and times; every
 * occurrence of a repeating event gets the new times on its own day. Lanes are recomputed.
 */
export function applyMove(days: WeekDay[], move: PendingMove): WeekDay[] {
  const moved = days.flatMap((day) =>
    day.segments
      .filter((segment) => segment.event.id === move.id)
      .map((segment) => ({ day, segment })),
  );
  if (moved.length === 0) return days;

  return days.map((day) => {
    const others = day.segments.filter((segment) => segment.event.id !== move.id);
    const mine = moved
      .filter((item) => (move.repeating ? item.day.key === day.key : move.slot.day === day.key))
      .slice(0, 1)
      .map(({ segment }) => ({
        ...segment,
        startMin: move.slot.startMin,
        endMin: move.slot.endMin,
        lane: 0,
        lanes: 1,
      }));
    if (mine.length === 0 && others.length === day.segments.length) return day;
    return { key: day.key, segments: assignLanes([...others, ...mine]) };
  });
}
