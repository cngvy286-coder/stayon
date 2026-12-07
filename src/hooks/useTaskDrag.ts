"use client";

import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";

import { autoScrollSpeed } from "@/lib/tasks/dragAutoScroll";
import { TASK_STATUSES, type Task, type TaskStatus } from "@/types/task";

/** Put this attribute (value: a task status) on each column a task can be dropped into. */
export const DROP_ATTRIBUTE = "data-drop-status";

export type TaskDrag = {
  id: string;
  title: string;
  /** The column the task came from. */
  from: TaskStatus;
  /** The column under the pointer now, or null when it is outside every column. */
  over: TaskStatus | null;
  /** Pointer position (viewport px). */
  x: number;
  y: number;
  /** Where the card was grabbed, relative to its top-left corner, so it does not jump. */
  offsetX: number;
  offsetY: number;
  /** Card width, for the copy that follows the pointer. */
  width: number;
};

/** The column under a point of the screen. */
function statusAt(x: number, y: number): TaskStatus | null {
  const element = document.elementFromPoint?.(x, y)?.closest(`[${DROP_ATTRIBUTE}]`);
  const value = element?.getAttribute(DROP_ATTRIBUTE);
  return TASK_STATUSES.find((status) => status === value) ?? null;
}

/**
 * Drag a task card to another column (Task 10.4) with Pointer Events, so mouse, pen and touch
 * all work without a library. Dragging starts from the card's handle only (which has
 * `touch-action: none`), so scrolling and the buttons inside the card behave as before.
 *
 * Dropping on another column calls `onDrop`; dropping outside, on the same column, pressing Esc or
 * a cancelled pointer (e.g. the browser took over the gesture) changes nothing. Near the top or
 * bottom of the screen the page scrolls by itself.
 */
export function useTaskDrag(onDrop: (id: string, status: TaskStatus) => void) {
  const [drag, setDrag] = useState<TaskDrag | null>(null);
  // The latest value for the window listeners, which are set up once per drag.
  const dragRef = useRef<TaskDrag | null>(null);
  const drop = useEffectEvent(onDrop);

  const update = useCallback((next: TaskDrag | null) => {
    dragRef.current = next;
    setDrag(next);
  }, []);

  const start = useCallback(
    (event: ReactPointerEvent<HTMLElement>, task: Pick<Task, "id" | "title" | "status">) => {
      // Main button / one finger only, one drag at a time.
      if (event.button !== 0 || dragRef.current) return;
      event.preventDefault();
      const handle = event.currentTarget;
      handle.setPointerCapture?.(event.pointerId);
      const card = (handle.closest("li") ?? handle).getBoundingClientRect();
      update({
        id: task.id,
        title: task.title,
        from: task.status,
        over: task.status,
        x: event.clientX,
        y: event.clientY,
        offsetX: event.clientX - card.left,
        offsetY: event.clientY - card.top,
        width: card.width,
      });
    },
    [update],
  );

  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;

    const moveTo = (x: number, y: number) => {
      const current = dragRef.current;
      if (current) update({ ...current, x, y, over: statusAt(x, y) });
    };
    const onMove = (event: PointerEvent) => {
      event.preventDefault();
      moveTo(event.clientX, event.clientY);
    };
    const onUp = (event: PointerEvent) => {
      const current = dragRef.current;
      update(null);
      if (!current) return;
      const over = statusAt(event.clientX, event.clientY);
      if (over && over !== current.from) drop(current.id, over);
    };
    const onCancel = () => update(null);
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      update(null);
    };

    // Scroll the page while the pointer rests near the top / bottom edge.
    let frame = requestAnimationFrame(function scroll() {
      const current = dragRef.current;
      if (current) {
        const speed = autoScrollSpeed(current.y, window.innerHeight);
        if (speed !== 0) {
          window.scrollBy(0, speed);
          moveTo(current.x, current.y);
        }
      }
      frame = requestAnimationFrame(scroll);
    });

    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey);
    };
  }, [dragging, update]);

  return { drag, start };
}
