import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { AddReminderButton } from "@/components/reminders/AddReminderButton";
import { CustomReminderList } from "@/components/reminders/CustomReminderList";
import { UpcomingReminders } from "@/components/reminders/UpcomingReminders";
import { Alert } from "@/components/ui/Alert";
import { getEventsForRange, getUserTimezone } from "@/lib/data/events";
import { getCustomReminders } from "@/lib/data/reminders";
import { getTasks } from "@/lib/data/tasks";
import {
  UPCOMING_DAYS,
  defaultReminderSlot,
  groupUpcoming,
  toCustomReminderView,
} from "@/lib/reminders/page";
import { buildReminders } from "@/lib/reminders/schedule";
import { expandRecurringEvents } from "@/lib/schedule/recurrence";
import { addDays, startOfWeek, toDateKey } from "@/lib/utils/date";

export const metadata: Metadata = { title: "Nhắc nhở" };

const DAY_MS = 24 * 60 * 60 * 1000;

export default function RemindersPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      {/* Everything depends on the signed-in user and the current time. */}
      <Suspense fallback={<RemindersSkeleton />}>
        <RemindersView />
      </Suspense>
    </div>
  );
}

async function RemindersView() {
  await connection();
  const timeZone = await getUserTimezone();
  const now = new Date();
  const todayKey = toDateKey(now, timeZone);

  const [storedEvents, tasks, custom] = await Promise.all([
    // A reminder fires at most 1 day before its event, so look one day past the list.
    getEventsForRange(now, new Date(now.getTime() + (UPCOMING_DAYS + 1) * DAY_MS), todayKey),
    getTasks(now),
    getCustomReminders(),
  ]);

  // The 7 days can reach into the next two weeks, so expand repeating series for all three.
  const thisWeek = startOfWeek(todayKey);
  const repeating = storedEvents.filter((event) => event.repeat_days);
  const events = [
    ...expandRecurringEvents(storedEvents, thisWeek, timeZone),
    ...expandRecurringEvents(repeating, addDays(thisWeek, 7), timeZone),
    ...expandRecurringEvents(repeating, addDays(thisWeek, 14), timeZone),
  ];

  const upcoming = groupUpcoming(
    buildReminders(events, tasks, now, timeZone, custom ?? [], UPCOMING_DAYS * DAY_MS),
    now,
    timeZone,
  );
  const slot = defaultReminderSlot(now, timeZone);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Nhắc nhở</h1>
          <p className="mt-1 text-ink-muted">
            Mọi nhắc nhở trong 7 ngày tới, và những nhắc nhở riêng bạn tự đặt.
          </p>
        </div>
        {custom && <AddReminderButton defaultDate={slot.date} defaultTime={slot.time} />}
      </div>

      {custom === null && (
        <Alert tone="error">
          Chưa đọc được nhắc nhở riêng. Nếu bạn vừa cập nhật STAYON, hãy chạy migration mới (xem{" "}
          <b>Cài đặt → Kiểm tra hệ thống</b>). Nhắc nhở của lịch và công việc vẫn chạy bình thường.
        </Alert>
      )}

      <section aria-labelledby="upcoming-title" className="flex flex-col gap-3">
        <h2 id="upcoming-title" className="text-lg font-semibold">
          Sắp tới
        </h2>
        <UpcomingReminders days={upcoming} />
      </section>

      {custom && (
        <section aria-labelledby="custom-title" className="flex flex-col gap-3">
          <h2 id="custom-title" className="text-lg font-semibold">
            Nhắc nhở riêng của bạn
          </h2>
          <CustomReminderList
            reminders={custom.map((reminder) => toCustomReminderView(reminder, now, timeZone))}
          />
        </section>
      )}
    </>
  );
}

function RemindersSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-4" aria-label="Đang tải nhắc nhở">
      <div className="h-9 w-48 rounded-lg bg-brand-100/60" />
      <div className="h-64 rounded-2xl bg-brand-50" />
      <div className="h-32 rounded-2xl bg-brand-50" />
    </div>
  );
}
