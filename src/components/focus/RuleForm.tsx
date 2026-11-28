"use client";

import { useActionState, useEffect, useState } from "react";

import type { BlockRuleFormState } from "@/app/(app)/focus/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { WeekdayPicker } from "@/components/ui/WeekdayPicker";
import { notifyExtension } from "@/lib/focus/extensionSignal";

const initialState: BlockRuleFormState = { status: "idle" };

export type RuleFormValues = {
  domain: string;
  /** ISO weekdays joined by commas, e.g. "1,2,3,4,5". */
  days: string;
  startTime: string;
  endTime: string;
};

/** A new rule starts as "weekdays, 08:00–11:30". */
export const NEW_RULE_DEFAULTS: RuleFormValues = {
  domain: "",
  days: "1,2,3,4,5",
  startTime: "08:00",
  endTime: "11:30",
};

type RuleFormProps = {
  action: (prev: BlockRuleFormState, formData: FormData) => Promise<BlockRuleFormState>;
  initialValues: RuleFormValues;
  submitLabel: string;
  onCancel: () => void;
  onSaved: () => void;
};

function parseDays(value: string | undefined) {
  return new Set((value ?? "").split(",").filter(Boolean).map(Number));
}

/** Rule fields shared by "Thêm luật" and "Sửa luật". */
export function RuleForm({ action, initialValues, submitLabel, onCancel, onSaved }: RuleFormProps) {
  const [state, formAction, pending] = useActionState(action, initialState);
  // After an error, show what the user typed; otherwise the pre-filled values.
  const values: Partial<Record<string, string>> = state.values ?? initialValues;
  const errors = state.fieldErrors;
  const [days, setDays] = useState(() => parseDays(initialValues.days));

  useEffect(() => {
    if (state.status !== "success") return;
    notifyExtension();
    onSaved();
  }, [state, onSaved]);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      {state.message && <Alert tone="error">{state.message}</Alert>}

      <FormField
        name="domain"
        label="Trang web cần chặn"
        placeholder="facebook.com"
        autoComplete="off"
        inputMode="url"
        hint="Dán cả đường link cũng được, STAYON tự lấy tên miền. Chặn luôn các trang con (m.facebook.com…)."
        defaultValue={values.domain}
        error={errors?.domain}
        required
      />

      <WeekdayPicker
        id="rule-days"
        label="Các thứ"
        name="days"
        value={days}
        onChange={setDays}
        error={errors?.days}
        presets
      />

      <div className="grid grid-cols-2 gap-3">
        <FormField
          name="startTime"
          label="Từ"
          type="time"
          defaultValue={values.startTime}
          error={errors?.startTime}
          required
        />
        <FormField
          name="endTime"
          label="Đến"
          type="time"
          hint="Sớm hơn giờ bắt đầu = qua đêm"
          defaultValue={values.endTime}
          error={errors?.endTime}
          required
        />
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
