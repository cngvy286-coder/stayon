"use client";

import { useCallback, useState } from "react";

import { createReminder } from "@/app/(app)/reminders/actions";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";

import { ReminderForm } from "./ReminderForm";

/** "Thêm nhắc nhở" button that opens the new-reminder form in a modal (Task 16.1). */
export function AddReminderButton({
  defaultDate,
  defaultTime,
}: {
  defaultDate: string;
  defaultTime: string;
}) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Icon name="plus" className="size-4" />
        Thêm nhắc nhở
      </Button>
      <Modal open={open} onClose={close} title="Thêm nhắc nhở">
        <ReminderForm
          action={createReminder}
          initialValues={{ date: defaultDate, time: defaultTime }}
          submitLabel="Lưu nhắc nhở"
          onCancel={close}
          onSaved={close}
        />
      </Modal>
    </>
  );
}
