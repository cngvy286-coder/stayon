"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import type { OnboardingData } from "@/lib/data/onboarding";
import { buildOnboarding } from "@/lib/onboarding/steps";

import { ProgressBar } from "./ProgressBar";

/** "1" once the user hid the card, or once they have seen the "all done" message. */
export const ONBOARDING_HIDDEN_KEY = "stayon:onboarding-hidden";

function noopSubscribe() {
  return () => {};
}

function readHidden(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_HIDDEN_KEY) === "1";
  } catch {
    return false;
  }
}

function rememberHidden() {
  try {
    localStorage.setItem(ONBOARDING_HIDDEN_KEY, "1");
  } catch {
    // Not saved: the card just comes back next visit.
  }
}

function readNotificationsOn(): boolean {
  return typeof Notification !== "undefined" && Notification.permission === "granted";
}

/**
 * "Bắt đầu với STAYON" on the dashboard (Task 15.2): four first steps that tick themselves
 * from real data. Hidden on the server so users who closed it never see it flash.
 */
export function GettingStarted({ data }: { data: OnboardingData }) {
  const hiddenBefore = useSyncExternalStore(noopSubscribe, readHidden, () => true);
  const notificationsOn = useSyncExternalStore(noopSubscribe, readNotificationsOn, () => false);
  const [hiddenNow, setHiddenNow] = useState(false);

  const onboarding = buildOnboarding({ ...data, notificationsOn });
  const { complete } = onboarding;

  // The "all done" message shows once; from the next visit the card stays away.
  useEffect(() => {
    if (complete && !hiddenBefore) rememberHidden();
  }, [complete, hiddenBefore]);

  if (hiddenBefore || hiddenNow) return null;

  const hide = () => {
    rememberHidden();
    setHiddenNow(true);
  };

  if (complete) {
    return (
      <section
        aria-labelledby="getting-started-title"
        className="flex flex-col gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-5 text-teal-900 sm:flex-row sm:items-center"
      >
        <div className="flex-1">
          <h2 id="getting-started-title" className="font-semibold">
            Bạn đã sẵn sàng 🎉
          </h2>
          <p className="mt-1 text-sm">
            Đã xong cả {onboarding.total} bước làm quen. Chúc bạn dùng STAYON thật hiệu quả!
          </p>
        </div>
        <Button variant="ghost" onClick={hide}>
          Đóng
        </Button>
      </section>
    );
  }

  const percent = Math.round((onboarding.doneCount / onboarding.total) * 100);

  return (
    <section
      aria-labelledby="getting-started-title"
      className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="getting-started-title" className="text-lg font-semibold">
            Bắt đầu với STAYON
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Đã xong {onboarding.doneCount}/{onboarding.total} bước. Mỗi bước tự đánh dấu khi bạn làm
            xong.
          </p>
        </div>
        <Button variant="ghost" onClick={hide}>
          Ẩn hướng dẫn
        </Button>
      </div>

      <ProgressBar percent={percent} label="Tiến độ làm quen STAYON" />

      <ol className="grid gap-2 sm:grid-cols-2">
        {onboarding.steps.map((step, index) => (
          <li
            key={step.id}
            className={`flex items-start gap-3 rounded-xl border p-3 ${
              step.done ? "border-teal-200 bg-teal-50/60" : "border-line"
            }`}
          >
            <span
              aria-hidden="true"
              className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold ${
                step.done ? "bg-teal-600 text-white" : "bg-brand-50 text-brand-700"
              }`}
            >
              {step.done ? <Icon name="tick" className="size-4" /> : index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`font-medium ${step.done ? "text-ink-muted line-through" : ""}`}>
                {step.title}
                <span className="sr-only">{step.done ? " (đã xong)" : " (chưa xong)"}</span>
              </p>
              {!step.done && (
                <>
                  <p className="mt-0.5 text-sm text-ink-muted">{step.description}</p>
                  <Link
                    href={step.href}
                    className="mt-1 inline-block text-sm font-semibold text-brand-700 hover:underline"
                  >
                    {step.action} →
                  </Link>
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
