"use client";

import { useOptimistic, useState, useTransition } from "react";

import { moveEvent } from "@/app/(app)/schedule/actions";
import { Alert } from "@/components/ui/Alert";
import { DROP_DAY_ATTRIBUTE, type EventDrag, useEventDrag } from "@/hooks/useEventDrag";
import { type PendingMove, applyMove } from "@/lib/schedule/eventDrag";
import type { DaySegment, WeekLayout } from "@/lib/schedule/weekLayout";
import { formatDayMonth, formatLongDate, formatMinutes, weekdayLabel } from "@/lib/utils/date";

import { Icon } from "@/components/ui/Icon";

import { EditableEvent } from "./EditableEvent";
import { withReminder } from "./eventLabel";
import { EVENT_COLOR_CLASSES } from "./eventColors";

type WeekGridProps = { layout: WeekLayout; todayKey: string; timeZone: string };

const HOUR_HEIGHT_REM = 3;

const timeRange = (startMin: number, endMin: number) =>
  `${formatMinutes(startMin)} – ${formatMinutes(endMin)}`;

/** Events that run past midnight can't be dragged (the form can't edit them either). */
const draggable = (segment: DaySegment) =>
  !segment.continuesBefore && !segment.continuesAfter && segment.endMin < 24 * 60;

/** What a screen reader hears after a drop. */
function announce(drag: EventDrag): string {
  const time = timeRange(drag.slot.startMin, drag.slot.endMin);
  if (drag.mode === "resize") return `Đã đổi “${drag.title}” thành ${time}.`;
  if (drag.repeating) return `Đã đổi giờ “${drag.title}” (mọi buổi) thành ${time}.`;
  return `Đã dời “${drag.title}” sang ${formatLongDate(drag.slot.day)}, ${time}.`;
}

/**
 * Desktop week view: 7 day columns on an hour grid.
 * Event blocks are positioned with inline top/height/left/width because those values
 * are computed per event; everything else is styled with Tailwind classes.
 *
 * Task 14.1: drag an event to another time / day, or its bottom edge to change its end. The
 * event shows at the new place at once (optimistic) while moveEvent saves it; on failure it goes
 * back and an error is shown.
 */
export function WeekGrid({ layout, todayKey, timeZone }: WeekGridProps) {
  const { startHour, endHour } = layout;
  const totalMinutes = (endHour - startHour) * 60;
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const percent = (minutes: number) => ((minutes - startHour * 60) / totalMinutes) * 100;

  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [, startTransition] = useTransition();
  const [days, addMove] = useOptimistic(layout.days, (current, move: PendingMove) =>
    applyMove(current, move),
  );

  const { drag, start, consumeClick } = useEventDrag(layout, (result) => {
    setError(null);
    setAnnouncement(announce(result));
    const { id, repeating, slot } = result;
    startTransition(async () => {
      addMove({ id, repeating, slot });
      const saved = await moveEvent(id, {
        date: slot.day,
        startMinutes: slot.startMin,
        endMinutes: slot.endMin,
      });
      if (!saved.ok) setError(saved.message);
    });
  });

  return (
    <div className="flex flex-col gap-3">
      {error && <Alert tone="error">{error}</Alert>}
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        {/* Day headers */}
        <div className="grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))] border-b border-line">
          <div />
          {days.map((day) => {
            const isToday = day.key === todayKey;
            return (
              <div
                key={day.key}
                className="flex flex-col items-center gap-0.5 border-l border-line py-2.5"
              >
                <span
                  className={`text-xs font-medium ${isToday ? "text-brand-700" : "text-ink-muted"}`}
                >
                  {weekdayLabel(day.key)}
                </span>
                <span
                  className={`grid h-8 min-w-8 place-items-center rounded-full px-1.5 text-sm font-semibold tabular-nums ${
                    isToday ? "bg-brand-600 text-white" : ""
                  }`}
                >
                  {formatDayMonth(day.key)}
                </span>
              </div>
            );
          })}
        </div>

        {/* Hour grid */}
        <div
          className="relative grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))]"
          style={{ height: `${hours.length * HOUR_HEIGHT_REM}rem` }}
        >
          <div className="relative">
            {hours.map((hour, i) => (
              <span
                key={hour}
                className="absolute right-2 -translate-y-1/2 text-xs text-ink-muted tabular-nums"
                style={{ top: `${(i / hours.length) * 100}%` }}
              >
                {i === 0 ? "" : formatMinutes(hour * 60)}
              </span>
            ))}
          </div>

          {days.map((day) => {
            const preview =
              drag?.active && !(drag.mode === "move" && drag.outside) && drag.slot.day === day.key
                ? drag
                : null;
            return (
              <div
                key={day.key}
                {...{ [DROP_DAY_ATTRIBUTE]: day.key }}
                className={`relative border-l border-line ${day.key === todayKey ? "bg-brand-50/40" : ""}`}
              >
                {hours.slice(1).map((hour, i) => (
                  <div
                    key={hour}
                    className="absolute inset-x-0 border-t border-line/70"
                    style={{ top: `${((i + 1) / hours.length) * 100}%` }}
                  />
                ))}

                {day.segments.map((segment) => {
                  const { event } = segment;
                  const top = percent(segment.startMin);
                  const height = percent(segment.endMin) - top;
                  const colors = EVENT_COLOR_CLASSES[event.color];
                  const time = timeRange(segment.startMin, segment.endMin);
                  const repeating = Boolean(event.repeat_days && event.repeat_days.length > 0);
                  const item = {
                    id: event.id,
                    title: event.title,
                    repeating,
                    from: { day: day.key, startMin: segment.startMin, endMin: segment.endMin },
                  };
                  const dragged = drag?.active && drag.id === event.id;

                  return (
                    <EditableEvent
                      key={event.id}
                      event={event}
                      timeZone={timeZone}
                      label={withReminder(`Sửa lịch: ${event.title}, ${time}`, event)}
                      className={`absolute flex flex-col justify-start overflow-hidden rounded-lg border-l-4 px-2 py-1 text-xs leading-tight shadow-sm ${colors.block} ${
                        dragged ? "opacity-40" : ""
                      }`}
                      style={{
                        top: `${top}%`,
                        height: `max(${height}%, 1.5rem)`,
                        left: `calc(${(segment.lane / segment.lanes) * 100}% + 2px)`,
                        width: `calc(${100 / segment.lanes}% - 4px)`,
                      }}
                      drag={
                        draggable(segment)
                          ? {
                              onMoveStart: (pointer) => start(pointer, item, "move"),
                              onResizeStart: (pointer) => start(pointer, item, "resize"),
                              consumeClick,
                            }
                          : undefined
                      }
                    >
                      <span className="flex w-full items-center gap-1 font-semibold">
                        <span className="truncate">{event.title}</span>
                        {event.repeat_days && (
                          <Icon name="repeat" className="size-3 shrink-0 opacity-70" />
                        )}
                        {event.remind_before_minutes !== null && (
                          <Icon name="bell" className="size-3 shrink-0 opacity-70" />
                        )}
                      </span>
                      <span className="block w-full truncate tabular-nums opacity-80">{time}</span>
                    </EditableEvent>
                  );
                })}

                {preview && (
                  // Where the event lands if dropped now.
                  <div
                    data-testid="drag-preview"
                    className="pointer-events-none absolute inset-x-0.5 z-10 flex flex-col overflow-hidden rounded-lg border-2 border-dashed border-brand-500 bg-brand-100/70 px-2 py-1 text-xs leading-tight font-semibold text-brand-800 shadow-md"
                    style={{
                      top: `${percent(preview.slot.startMin)}%`,
                      height: `max(${percent(preview.slot.endMin) - percent(preview.slot.startMin)}%, 1.5rem)`,
                    }}
                  >
                    <span className="truncate tabular-nums">
                      {timeRange(preview.slot.startMin, preview.slot.endMin)}
                    </span>
                    {preview.repeating && preview.mode === "move" && (
                      <span className="truncate font-normal">Lịch lặp lại: chỉ đổi giờ</span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
