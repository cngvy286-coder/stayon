import { EVENT_COLUMNS } from "@/lib/data/events";
import { TASK_COLUMNS } from "@/lib/data/tasks";
import { REMINDER_GRACE_MS, type Reminder } from "@/lib/reminders/schedule";
import type { AdminClient } from "@/lib/supabase/admin";
import { DEFAULT_TIMEZONE, isValidTimeZone } from "@/lib/utils/date";
import type { CalendarEvent } from "@/types/event";
import { CUSTOM_REMINDER_COLUMNS, type CustomReminder } from "@/types/reminder";
import type { Task } from "@/types/task";

import { dueReminders } from "./due";

const DAY_MS = 24 * 60 * 60 * 1000;

/** What public/sw.js receives and shows. */
export type PushPayload = {
  title: string;
  body: string;
  /** Page to open on click. */
  href: string;
  /** Same tag as the in-tab notification (Task 4.2), so the OS shows only one. */
  tag: string;
};

export type PushTarget = { endpoint: string; keys: { p256dh: string; auth: string } };

/** Sends one push; rejects with `{ statusCode }` like the web-push library. */
export type SendPush = (target: PushTarget, payload: string) => Promise<unknown>;

export type SendSummary = { due: number; sent: number; failed: number; removed: number };

type SubscriptionRow = { user_id: string; endpoint: string; p256dh: string; auth: string };
type Owned<T> = T & { user_id: string };

function groupByUser<T extends { user_id: string }>(rows: T[]) {
  const map = new Map<string, T[]>();
  for (const row of rows) map.set(row.user_id, [...(map.get(row.user_id) ?? []), row]);
  return map;
}

function statusCodeOf(error: unknown): number | undefined {
  if (typeof error === "object" && error !== null && "statusCode" in error) {
    const code = (error as { statusCode: unknown }).statusCode;
    return typeof code === "number" ? code : undefined;
  }
  return undefined;
}

export function toPayload(reminder: Reminder): PushPayload {
  return { title: reminder.title, body: reminder.body, href: reminder.href, tag: reminder.id };
}

/**
 * The every-minute job: find every reminder that is due for users with push turned on,
 * claim it in push_deliveries (so it is sent once even if two runs overlap), push it to
 * each of the user's devices, and forget devices the push service says are gone.
 */
export async function sendDueReminders(
  supabase: AdminClient,
  send: SendPush,
  now: Date,
): Promise<SendSummary> {
  const summary: SendSummary = { due: 0, sent: 0, failed: 0, removed: 0 };

  const subs = await supabase.from("push_subscriptions").select("user_id, endpoint, p256dh, auth");
  if (subs.error) throw new Error(`Could not load push devices: ${subs.error.message}`);
  const devices = groupByUser((subs.data ?? []) as SubscriptionRow[]);
  const userIds = [...devices.keys()];
  if (userIds.length === 0) return summary;

  const from = new Date(now.getTime() - REMINDER_GRACE_MS).toISOString();
  // A reminder fires at most 1 day (the longest choice) before its start / deadline.
  const to = new Date(now.getTime() + DAY_MS).toISOString();
  // repeat_until is a local date; two days back covers every timezone.
  const seriesEndFrom = new Date(now.getTime() - 2 * DAY_MS).toISOString().slice(0, 10);

  const [profiles, oneOff, repeating, tasks, custom] = await Promise.all([
    supabase.from("profiles").select("id, timezone").in("id", userIds),
    supabase
      .from("events")
      .select(`${EVENT_COLUMNS}, user_id`)
      .in("user_id", userIds)
      .is("repeat_days", null)
      .not("remind_before_minutes", "is", null)
      .gte("start_at", from)
      .lte("start_at", to),
    supabase
      .from("events")
      .select(`${EVENT_COLUMNS}, user_id`)
      .in("user_id", userIds)
      .not("repeat_days", "is", null)
      .not("remind_before_minutes", "is", null)
      .lte("start_at", to)
      .or(`repeat_until.is.null,repeat_until.gte.${seriesEndFrom}`),
    supabase
      .from("tasks")
      .select(`${TASK_COLUMNS}, user_id`)
      .in("user_id", userIds)
      .neq("status", "done")
      .not("remind_before_minutes", "is", null)
      .gte("due_at", from)
      .lte("due_at", to),
    // The user's own reminders (Task 16.1): one-off ones due now, and every started repeat.
    supabase
      .from("reminders")
      .select(`${CUSTOM_REMINDER_COLUMNS}, user_id`)
      .in("user_id", userIds)
      .lte("remind_at", to)
      .or(`repeat.not.is.null,remind_at.gte.${from}`),
  ]);
  const loadError = profiles.error ?? oneOff.error ?? repeating.error ?? tasks.error;
  if (loadError) throw new Error(`Could not load reminders: ${loadError.message}`);

  const timeZones = new Map(
    ((profiles.data ?? []) as { id: string; timezone: string | null }[]).map((p) => [
      p.id,
      p.timezone && isValidTimeZone(p.timezone) ? p.timezone : DEFAULT_TIMEZONE,
    ]),
  );
  const eventsByUser = groupByUser([
    ...((oneOff.data ?? []) as Owned<CalendarEvent>[]),
    ...((repeating.data ?? []) as Owned<CalendarEvent>[]),
  ]);
  const tasksByUser = groupByUser((tasks.data ?? []) as Owned<Task>[]);
  // A missing reminders table (migration not run yet) must not stop event / task reminders.
  if (custom.error) console.error("push send: could not load reminders:", custom.error.message);
  const customByUser = groupByUser(
    custom.error ? [] : ((custom.data ?? []) as Owned<CustomReminder>[]),
  );

  const due = new Map<string, Reminder>();
  for (const userId of userIds) {
    const reminders = dueReminders(
      eventsByUser.get(userId) ?? [],
      tasksByUser.get(userId) ?? [],
      now,
      timeZones.get(userId) ?? DEFAULT_TIMEZONE,
      customByUser.get(userId) ?? [],
    );
    for (const reminder of reminders) due.set(`${userId}|${reminder.id}`, reminder);
  }
  summary.due = due.size;
  if (due.size === 0) return summary;

  // Claim first: only rows this run inserted come back, so overlapping runs never double-send.
  const claim = await supabase
    .from("push_deliveries")
    .upsert(
      [...due.keys()].map((key) => {
        const [user_id, reminder_id] = key.split("|");
        return { user_id, reminder_id };
      }),
      { onConflict: "user_id,reminder_id", ignoreDuplicates: true },
    )
    .select("user_id, reminder_id");
  if (claim.error) throw new Error(`Could not record deliveries: ${claim.error.message}`);

  const gone = new Set<string>();
  const jobs = ((claim.data ?? []) as { user_id: string; reminder_id: string }[]).flatMap(
    ({ user_id, reminder_id }) => {
      const reminder = due.get(`${user_id}|${reminder_id}`);
      if (!reminder) return [];
      const payload = JSON.stringify(toPayload(reminder));
      return (devices.get(user_id) ?? []).map(async (device) => {
        try {
          await send(
            { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
            payload,
          );
          summary.sent += 1;
        } catch (error) {
          summary.failed += 1;
          const status = statusCodeOf(error);
          // 404 / 410: the device unsubscribed or the subscription expired.
          if (status === 404 || status === 410) gone.add(device.endpoint);
          else console.error("push send failed:", status ?? "network error");
        }
      });
    },
  );
  await Promise.all(jobs);

  if (gone.size > 0) {
    const removed = await supabase
      .from("push_subscriptions")
      .delete()
      .in("endpoint", [...gone]);
    if (!removed.error) summary.removed = gone.size;
  }
  return summary;
}
