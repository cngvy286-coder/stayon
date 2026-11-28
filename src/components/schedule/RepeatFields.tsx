"use client";

import { useRef, useState } from "react";

import { FormField } from "@/components/ui/FormField";
import { WeekdayPicker } from "@/components/ui/WeekdayPicker";
import { isDateKey, isoWeekday } from "@/lib/utils/date";

type RepeatFieldsProps = {
  /** "on" when the event already repeats. */
  defaultRepeat?: string;
  /** ISO weekdays joined by commas, e.g. "1,3". */
  defaultDays?: string;
  defaultUntil?: string;
  errors?: { repeatDays?: string; repeatUntil?: string };
};

function parseDays(value: string | undefined) {
  return new Set((value ?? "").split(",").filter(Boolean).map(Number));
}

/**
 * "Lặp lại hàng tuần" checkbox; when ticked, weekday toggles (T2 … CN) and an optional end date.
 * Sends repeat=on, one repeatDays=<1..7> per ticked weekday, and repeatUntil.
 */
export function RepeatFields({
  defaultRepeat,
  defaultDays,
  defaultUntil,
  errors,
}: RepeatFieldsProps) {
  const ref = useRef<HTMLFieldSetElement>(null);
  const [repeat, setRepeat] = useState(defaultRepeat === "on");
  const [days, setDays] = useState(() => parseDays(defaultDays));

  const toggleRepeat = (checked: boolean) => {
    setRepeat(checked);
    if (checked && days.size === 0) {
      // Pre-select the weekday of the date currently chosen in the form.
      const dateInput = ref.current?.form?.elements.namedItem("date");
      const date = dateInput instanceof HTMLInputElement ? dateInput.value : "";
      if (isDateKey(date)) setDays(new Set([isoWeekday(date)]));
    }
  };

  return (
    <fieldset ref={ref} className="flex flex-col gap-3">
      <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
        <input
          type="checkbox"
          name="repeat"
          checked={repeat}
          onChange={(event) => toggleRepeat(event.target.checked)}
          className="size-4 accent-brand-600"
        />
        Lặp lại hàng tuần
      </label>

      {repeat && (
        <div className="flex flex-col gap-3 rounded-xl bg-brand-50/60 p-3">
          <WeekdayPicker
            id="repeat-days"
            label="Các thứ trong tuần"
            name="repeatDays"
            value={days}
            onChange={setDays}
            error={errors?.repeatDays}
          />

          <FormField
            name="repeatUntil"
            label="Lặp đến ngày"
            type="date"
            hint="Để trống nếu lặp mãi."
            defaultValue={defaultUntil}
            error={errors?.repeatUntil}
          />
        </div>
      )}
    </fieldset>
  );
}
