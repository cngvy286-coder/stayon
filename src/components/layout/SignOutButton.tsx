"use client";

import { useTransition } from "react";

import { signOut } from "@/app/(auth)/actions";
import { Icon } from "@/components/ui/Icon";
import { releasePushSubscription } from "@/lib/push/browser";

type SignOutButtonProps = { className: string };

/**
 * "Đăng xuất": first stops push reminders on this device (Task 4.4), so a shared computer
 * doesn't keep showing this account's reminders, then signs out. Signing out never waits
 * on push for more than a few seconds and still happens if that step fails.
 */
export function SignOutButton({ className }: SignOutButtonProps) {
  const [pending, startTransition] = useTransition();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const formData = new FormData();
          const endpoint = await releasePushSubscription();
          if (endpoint) formData.set("pushEndpoint", endpoint);
          await signOut(formData);
        });
      }}
    >
      <button type="submit" disabled={pending} className={className}>
        <Icon name="logOut" />
        {pending ? "Đang đăng xuất..." : "Đăng xuất"}
      </button>
    </form>
  );
}
