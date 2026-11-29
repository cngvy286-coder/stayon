"use client";

import { startTransition, useActionState, useEffect, useState } from "react";

import { type ProfileFormState, updateProfile } from "@/app/(app)/settings/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import type { Profile } from "@/lib/data/profile";
import { notifyExtension } from "@/lib/focus/extensionSignal";
import { type TimezoneOption, findListedZone } from "@/lib/utils/timezones";

const initialState: ProfileFormState = { status: "idle" };

type ProfileFormProps = {
  profile: Profile;
  timezones: { popular: TimezoneOption[]; others: TimezoneOption[] };
};

/** "Thông tin cá nhân": display name and timezone. */
export function ProfileForm({ profile, timezones }: ProfileFormProps) {
  const [state, formAction, pending] = useActionState(updateProfile, initialState);
  // Controlled, so the values survive the form reset after each submit.
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [timezone, setTimezone] = useState(profile.timezone);
  const [deviceNote, setDeviceNote] = useState<string | null>(null);
  const errors = state.fieldErrors;

  useEffect(() => {
    // The Chrome extension re-reads the timezone right away (Task 5.3 signal).
    if (state.status === "success") notifyExtension();
  }, [state]);

  const useDeviceTimezone = () => {
    const device = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const listed = [...timezones.popular, ...timezones.others].map((o) => o.value);
    const match = device ? findListedZone(device, listed) : null;
    if (match) {
      setTimezone(match);
      setDeviceNote(`Đã chọn múi giờ của máy này: ${match}. Bấm Lưu thay đổi để áp dụng.`);
    } else {
      setDeviceNote("Không đọc được múi giờ của máy này. Hãy chọn trong danh sách.");
    }
  };

  return (
    <form
      // Submitted by hand (not `action=`) so React doesn't reset the form afterwards:
      // the controlled select would otherwise lose the saved timezone.
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
      noValidate
      className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-5 sm:p-6"
    >
      <h2 className="text-lg font-semibold">Thông tin cá nhân</h2>

      {state.status === "success" && <Alert tone="success">Đã lưu thay đổi.</Alert>}
      {state.message && <Alert tone="error">{state.message}</Alert>}

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Email</span>
        <p className="h-11 rounded-xl border border-line bg-canvas px-3.5 leading-11 text-ink-muted">
          {profile.email}
        </p>
      </div>

      <FormField
        name="displayName"
        label="Tên hiển thị"
        autoComplete="nickname"
        maxLength={50}
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
        hint="Dùng trong lời chào ở trang Tổng quan."
        error={errors?.displayName}
        required
      />

      <div className="flex flex-col gap-1.5">
        <label htmlFor="timezone" className="text-sm font-medium">
          Múi giờ
        </label>
        <select
          id="timezone"
          name="timezone"
          value={timezone}
          onChange={(event) => {
            setTimezone(event.target.value);
            setDeviceNote(null);
          }}
          aria-invalid={errors?.timezone ? true : undefined}
          aria-describedby="timezone-hint"
          className="h-11 rounded-xl border border-line bg-surface px-3 text-ink outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100 aria-[invalid=true]:border-rose-400"
        >
          <optgroup label="Hay dùng">
            {timezones.popular.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </optgroup>
          <optgroup label="Tất cả múi giờ">
            {timezones.others.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </optgroup>
        </select>
        {errors?.timezone && (
          <p role="alert" className="text-sm text-rose-600">
            {errors.timezone}
          </p>
        )}
        <button
          type="button"
          onClick={useDeviceTimezone}
          className="self-start text-sm font-medium text-brand-700 hover:underline"
        >
          Dùng múi giờ của máy này
        </button>
        {deviceNote && <p className="text-sm text-ink-muted">{deviceNote}</p>}
        <p id="timezone-hint" className="text-sm text-ink-muted">
          Lịch, công việc và nhắc nhở hiển thị theo múi giờ này (thời điểm không đổi, chỉ đổi giờ
          hiển thị). Luật chặn web hiểu giờ theo múi giờ này: &quot;08:00–11:30&quot; là 08:00–11:30
          giờ của múi giờ bạn chọn.
        </p>
      </div>

      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Đang lưu..." : "Lưu thay đổi"}
      </Button>
    </form>
  );
}
