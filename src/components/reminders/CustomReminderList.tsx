"use client";

import { useCallback, useState } from "react";

import { deleteReminder, updateReminder } from "@/app/(app)/reminders/actions";
import { Button } from "@/components/ui/Button";
import { ConfirmDeleteButton } from "@/components/ui/ConfirmDeleteButton";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import type { CustomReminderView } from "@/lib/reminders/page";

import { ReminderForm } from "./ReminderForm";

/** "Nhắc nhở riêng của bạn": each reminder with Sửa / Xóa (Task 16.1). */
export function CustomReminderList({ reminders }: { reminders: CustomReminderView[] }) {
  if (reminders.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-line px-5 py-6 text-sm text-ink-muted">
        Bạn chưa có nhắc nhở riêng nào. Bấm <b>Thêm nhắc nhở</b> để tạo, ví dụ “Uống nước” lúc 15:00
        hằng ngày.
      </p>
    );
  }

  return (
    <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-surface">
      {reminders.map((reminder) => (
        <CustomReminderItem key={reminder.id} reminder={reminder} />
      ))}
    </ul>
  );
}

function CustomReminderItem({ reminder }: { reminder: CustomReminderView }) {
  const [editing, setEditing] = useState(false);
  const close = useCallback(() => setEditing(false), []);

  return (
    <li className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className={`font-medium ${reminder.past ? "text-ink-muted" : ""}`}>
          {reminder.title}
          {reminder.past && (
            <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-normal text-ink-muted">
              Đã qua
            </span>
          )}
        </p>
        <p className="text-sm text-ink-muted">
          <Icon name={reminder.repeat ? "repeat" : "bell"} className="mr-1 inline size-3.5" />
          {reminder.schedule}
          {reminder.next && <> · {reminder.next}</>}
        </p>
        {reminder.note && <p className="mt-0.5 text-sm text-ink-muted">{reminder.note}</p>}
      </div>
      <Button
        variant="secondary"
        onClick={() => setEditing(true)}
        aria-label={`Sửa nhắc nhở ${reminder.title}`}
      >
        Sửa
      </Button>
      <Modal open={editing} onClose={close} title="Sửa nhắc nhở">
        <div className="flex flex-col gap-4">
          <ReminderForm
            action={updateReminder.bind(null, reminder.id)}
            initialValues={{
              title: reminder.title,
              date: reminder.date,
              time: reminder.time,
              repeat: reminder.repeat,
              note: reminder.note ?? "",
            }}
            submitLabel="Lưu thay đổi"
            onCancel={close}
            onSaved={close}
          />
          <div className="border-t border-line pt-4">
            <ConfirmDeleteButton
              label="Xóa nhắc nhở"
              question={
                reminder.repeat
                  ? "Xóa nhắc nhở này và mọi lần lặp sau? Không thể hoàn tác."
                  : "Xóa nhắc nhở này? Không thể hoàn tác."
              }
              onConfirm={() => deleteReminder(reminder.id)}
              onDeleted={close}
            />
          </div>
        </div>
      </Modal>
    </li>
  );
}
