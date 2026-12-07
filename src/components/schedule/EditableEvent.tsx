"use client";

import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useCallback,
  useMemo,
  useState,
} from "react";

import { updateEvent } from "@/app/(app)/schedule/actions";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { eventToFormValues } from "@/lib/schedule/eventFormValues";
import { formatDayMonth } from "@/lib/utils/date";
import type { CalendarEvent } from "@/types/event";

import { DeleteEventButton } from "./DeleteEventButton";
import { EventForm } from "./EventForm";

type EditableEventProps = {
  event: CalendarEvent;
  timeZone: string;
  /** Accessible name of the button, e.g. "Sửa lịch: Toán, 07:30 – 09:30". */
  label: string;
  className?: string;
  /** Position of a block in the week grid (computed per event). */
  style?: CSSProperties;
  children: ReactNode;
  /** Week grid only (Task 14.1): drag the event, or its bottom edge, to a new slot. */
  drag?: {
    onMoveStart: (event: ReactPointerEvent<HTMLElement>) => void;
    onResizeStart: (event: ReactPointerEvent<HTMLElement>) => void;
    /** True when the click ends a drag and must not open the form. */
    consumeClick: () => boolean;
  };
};

/** Renders an event as a button; clicking it opens the "Sửa lịch" modal. */
export function EditableEvent({
  event,
  timeZone,
  label,
  className,
  style,
  children,
  drag,
}: EditableEventProps) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const { spansDays, ...initialValues } = eventToFormValues(event, timeZone);
  const save = useMemo(() => updateEvent.bind(null, event.id), [event.id]);
  const repeating = initialValues.repeat === "on";

  return (
    <>
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={() => {
          if (drag?.consumeClick()) return;
          setOpen(true);
        }}
        onPointerDown={drag?.onMoveStart}
        className={`cursor-pointer text-left ${drag ? "select-none" : ""} transition-[filter] hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500 ${className ?? ""}`}
        style={style}
      >
        {children}
        {drag && (
          // Bottom edge: drag to change the end time. Hidden from screen readers
          // (the edit form does the same with the keyboard).
          <span
            aria-hidden
            title="Kéo để đổi giờ kết thúc"
            onPointerDown={drag.onResizeStart}
            className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize"
          />
        )}
      </button>

      <Modal open={open} onClose={close} title="Sửa lịch">
        {spansDays ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm leading-relaxed text-ink-muted">
              <span className="font-semibold text-ink">{event.title}</span> kéo dài qua nửa đêm (bắt
              đầu {initialValues.startTime} ngày {formatDayMonth(initialValues.date)}). Form hiện
              chưa sửa được lịch qua nhiều ngày, bạn chỉ có thể xóa lịch này.
            </p>
            <div className="flex justify-between gap-2">
              <DeleteEventButton eventId={event.id} repeating={repeating} onDeleted={close} />
              <Button variant="ghost" onClick={close}>
                Đóng
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {repeating && (
              <p className="flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800">
                <Icon name="repeat" className="size-4 shrink-0" />
                Lịch lặp lại: thay đổi sẽ áp dụng cho tất cả các buổi.
              </p>
            )}
            <EventForm
              action={save}
              initialValues={initialValues}
              submitLabel="Lưu thay đổi"
              onCancel={close}
              onSaved={close}
            />
            <div className="border-t border-line pt-4">
              <DeleteEventButton eventId={event.id} repeating={repeating} onDeleted={close} />
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
