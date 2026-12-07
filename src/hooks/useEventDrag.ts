"use client";

import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";

import {
  DRAG_THRESHOLD_PX,
  type DragMode,
  type EventSlot,
  dragSlot,
  pixelsToMinutes,
  slotChanged,
} from "@/lib/schedule/eventDrag";
import type { WeekLayout } from "@/lib/schedule/weekLayout";

/** Put this attribute (value: the day's date key) on each day column of the week grid. */
export const DROP_DAY_ATTRIBUTE = "data-drop-day";

/** What is being dragged and where it would land. */
export type EventDrag = {
  id: string;
  title: string;
  mode: DragMode;
  /** A repeating series only changes its times, never its day. */
  repeating: boolean;
  from: EventSlot;
  /** Where the event would land if dropped now. */
  slot: EventSlot;
  /** The pointer moved far enough to be a drag (otherwise the press is a click). */
  active: boolean;
  /** The pointer is outside the grid: dropping cancels a move. */
  outside: boolean;
};

type DragStart = Pick<EventDrag, "id" | "title" | "repeating" | "from">;

type Gesture = EventDrag & { x0: number; y0: number; columnPx: number };

/** The day column under a point of the screen. */
function dayAt(x: number, y: number): string | null {
  const element = document.elementFromPoint?.(x, y)?.closest(`[${DROP_DAY_ATTRIBUTE}]`);
  return element?.getAttribute(DROP_DAY_ATTRIBUTE) ?? null;
}

/**
 * Drag an event on the week grid (Task 14.1) with Pointer Events, without a library.
 * - "move" (press on the event): change its day and / or times, keeping its length.
 * - "resize" (press on its bottom edge): change its end time.
 * Times snap to 15 minutes. A press that moves less than a few pixels stays a click, so the edit
 * form still opens; after a real drag `consumeClick()` returns true once so the click that
 * follows is ignored. Esc, a cancelled pointer or dropping a move outside the grid changes nothing.
 */
export function useEventDrag(
  grid: Pick<WeekLayout, "startHour" | "endHour">,
  onDrop: (drag: EventDrag) => void,
) {
  const [drag, setDrag] = useState<EventDrag | null>(null);
  const gestureRef = useRef<Gesture | null>(null);
  const suppressClickRef = useRef(false);
  const drop = useEffectEvent(onDrop);
  const gridRef = useRef(grid);
  useEffect(() => {
    gridRef.current = grid;
  }, [grid]);

  const update = useCallback((next: Gesture | null) => {
    gestureRef.current = next;
    if (next?.active) suppressClickRef.current = true;
    setDrag(next && { ...next });
  }, []);

  const start = useCallback(
    (event: ReactPointerEvent<HTMLElement>, item: DragStart, mode: DragMode) => {
      // Main button only, one drag at a time.
      if (event.button !== 0 || gestureRef.current) return;
      suppressClickRef.current = false;
      // The resize edge sits inside the event: don't also start a move.
      event.stopPropagation();
      const target = event.currentTarget;
      target.setPointerCapture?.(event.pointerId);
      const column = target.closest(`[${DROP_DAY_ATTRIBUTE}]`);
      update({
        ...item,
        mode,
        slot: item.from,
        active: false,
        outside: false,
        x0: event.clientX,
        y0: event.clientY,
        columnPx: column?.getBoundingClientRect().height ?? 0,
      });
    },
    [update],
  );

  /** True once after a drag: the click that ends it must not open the edit form. */
  const consumeClick = useCallback(() => {
    const suppress = suppressClickRef.current;
    suppressClickRef.current = false;
    return suppress;
  }, []);

  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;

    const onMove = (event: PointerEvent) => {
      const current = gestureRef.current;
      if (!current) return;
      const dx = event.clientX - current.x0;
      const dy = event.clientY - current.y0;
      if (!current.active && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;

      const { startHour, endHour } = gridRef.current;
      const deltaMin = pixelsToMinutes(dy, current.columnPx, (endHour - startHour) * 60);
      const day = dayAt(event.clientX, event.clientY);
      const target = current.repeating || !day ? current.from.day : day;
      update({
        ...current,
        active: true,
        outside: day === null,
        slot: dragSlot(current.mode, current.from, target, deltaMin, gridRef.current),
      });
    };
    const onUp = () => {
      const current = gestureRef.current;
      update(null);
      if (!current?.active) return;
      const cancelled = current.mode === "move" && current.outside;
      if (!cancelled && slotChanged(current.from, current.slot)) {
        drop({
          id: current.id,
          title: current.title,
          mode: current.mode,
          repeating: current.repeating,
          from: current.from,
          slot: current.slot,
          active: true,
          outside: false,
        });
      }
    };
    const onCancel = () => update(null);
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      update(null);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey);
    };
  }, [dragging, update]);

  return { drag, start, consumeClick };
}
