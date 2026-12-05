import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { ChangePasswordForm } from "@/components/settings/ChangePasswordForm";
import { ProfileForm } from "@/components/settings/ProfileForm";
import { PushSettings } from "@/components/settings/PushSettings";
import { ThemeSettings } from "@/components/settings/ThemeSettings";
import { getProfile } from "@/lib/data/profile";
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

      <PushSettings vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />

      <ChangePasswordForm />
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
