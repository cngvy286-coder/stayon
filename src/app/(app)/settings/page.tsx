import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { AccountDataSettings } from "@/components/settings/AccountDataSettings";
import { CalendarFeedSettings } from "@/components/settings/CalendarFeedSettings";
import { ChangePasswordForm } from "@/components/settings/ChangePasswordForm";
import { ProfileForm } from "@/components/settings/ProfileForm";
import { PushSettings } from "@/components/settings/PushSettings";
import { SystemCheck } from "@/components/settings/SystemCheck";
import { ThemeSettings } from "@/components/settings/ThemeSettings";
import { getCalendarFeedStatus } from "@/lib/data/calendarFeed";
import { getProfile } from "@/lib/data/profile";
import { getSystemCheck } from "@/lib/data/systemCheck";
import { timezoneOptions } from "@/lib/utils/timezones";

export const metadata: Metadata = { title: "Cài đặt" };

export default function SettingsPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Cài đặt</h1>
        <p className="mt-1 text-ink-muted">Thông tin tài khoản STAYON của bạn.</p>
      </div>

      {/* Depends on the signed-in user (and the current time for timezone offsets). */}
      <Suspense
        fallback={
          <div
            aria-label="Đang tải cài đặt"
            className="h-80 animate-pulse rounded-2xl border border-line bg-brand-50/60"
          />
        }
      >
        <ProfileLoader />
      </Suspense>

      <ThemeSettings />

      <Suspense
        fallback={
          <div
            aria-label="Đang tải đồng bộ lịch"
            className="h-40 animate-pulse rounded-2xl border border-line bg-brand-50/60"
          />
        }
      >
        <CalendarFeedLoader />
      </Suspense>

      <PushSettings vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />

      <ChangePasswordForm />

      <AccountDataSettings />

      <Suspense
        fallback={
          <div
            aria-label="Đang kiểm tra hệ thống"
            className="h-64 animate-pulse rounded-2xl border border-line bg-brand-50/60"
          />
        }
      >
        <SystemCheckLoader />
      </Suspense>
    </div>
  );
}

async function ProfileLoader() {
  await connection();
  const profile = await getProfile();
  // Offsets are computed now, so summer time shows correctly.
  const options = timezoneOptions(new Date(), profile.timezone);

  return <ProfileForm profile={profile} timezones={options} />;
}

async function CalendarFeedLoader() {
  await connection();
  const [feed, profile] = await Promise.all([getCalendarFeedStatus(), getProfile()]);
  return <CalendarFeedSettings createdAt={feed?.createdAt ?? null} timeZone={profile.timezone} />;
}

async function SystemCheckLoader() {
  await connection();
  return <SystemCheck check={await getSystemCheck()} />;
}
