"use client";

import { useActionState, useEffect } from "react";

import type { ReminderFormState } from "@/app/(app)/reminders/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { CUSTOM_REPEAT_LABELS } from "@/lib/reminders/custom";
import { CUSTOM_REMINDER_REPEATS } from "@/types/reminder";

const initialState: ReminderFormState = { status: "idle" };

export type ReminderFormValues = {
  title: string;
  date: string;
  time: string;
  repeat: string;
  note: string;
};

type ReminderFormProps = {
  /** Server Action that saves the form (createReminder, or updateReminder bound to an id). */
  action: (prev: ReminderFormState, formData: FormData) => Promise<ReminderFormState>;
  initialValues: Partial<ReminderFormValues>;
  submitLabel: string;
  onCancel: () => void;
  onSaved: () => void;
};

/** Fields shared by the "Thêm nhắc nhở" and "Sửa nhắc nhở" forms (Task 16.1). */
export function ReminderForm({
  action,
  initialValues,
  submitLabel,
  onCancel,
  onSaved,
}: ReminderFormProps) {
  const [state, formAction, pending] = useActionState(action, initialState);
  // After an error, show what the user typed; otherwise the pre-filled values.
  const values: Partial<Record<string, string>> = state.values ?? initialValues;
  const errors = state.fieldErrors;

  useEffect(() => {
    if (state.status === "success") onSaved();
  }, [state, onSaved]);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      {state.message && <Alert tone="error">{state.message}</Alert>}

      <FormField
        name="title"
        label="Nhắc gì"
        placeholder="VD: Uống nước"
        maxLength={100}
        autoComplete="off"
        defaultValue={values.title}
        error={errors?.title}
        required
      />

      <div className="grid grid-cols-2 gap-3">
        <FormField
          name="date"
          label="Ngày"
          type="date"
          defaultValue={values.date}
          error={errors?.date}
          required
        />
        <FormField
          name="time"
          label="Giờ"
          type="time"
          defaultValue={values.time}
          error={errors?.time}
          required
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="reminder-repeat" className="text-sm font-medium">
          Lặp lại
        </label>
        <select
          id="reminder-repeat"
          name="repeat"
          defaultValue={values.repeat ?? ""}
          aria-invalid={errors?.repeat ? true : undefined}
          className="h-11 rounded-xl border border-line bg-surface px-3 text-ink outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
        >
          <option value="">Không lặp (một lần)</option>
          {CUSTOM_REMINDER_REPEATS.map((repeat) => (
            <option key={repeat} value={repeat}>
              {CUSTOM_REPEAT_LABELS[repeat]}
            </option>
          ))}
        </select>
        {errors?.repeat ? (
          <p className="text-sm text-rose-600">{errors.repeat}</p>
        ) : (
          <p className="text-sm text-ink-muted">
            Lặp lại thì nhắc cùng giờ, bắt đầu từ ngày đã chọn. “Hằng tuần” nhắc vào đúng thứ của
            ngày đó.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="reminder-note" className="text-sm font-medium">
          Ghi chú <span className="font-normal text-ink-muted">(không bắt buộc)</span>
        </label>
        <textarea
          id="reminder-note"
          name="note"
          rows={2}
          maxLength={1000}
          placeholder="Hiện trong thông báo, VD: Một cốc to nhé"
          defaultValue={values.note}
          aria-invalid={errors?.note ? true : undefined}
          className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-ink outline-none placeholder:text-ink-muted/60 focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
        />
        {errors?.note && <p className="text-sm text-rose-600">{errors.note}</p>}
      </div>

      <div className="mt-2 flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel} disabled={pending}>
          Hủy
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Đang lưu..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}
