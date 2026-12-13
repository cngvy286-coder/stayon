import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AdminClient } from "@/lib/supabase/admin";

import { type SendPush, sendDueReminders } from "./sendDueReminders";

const vn = (local: string) => new Date(`${local}:00+07:00`).toISOString();
const NOW = new Date(vn("2026-12-03T12:45"));

type Call = { table: string; ops: [string, unknown[]][] };

/**
 * A tiny stand-in for the Supabase query builder: every method chains, and awaiting
 * the query asks `respond` for { data, error } based on the table and the calls made.
 */
function fakeSupabase(respond: (call: Call) => { data?: unknown; error?: unknown }) {
  const calls: Call[] = [];
  const from = (table: string) => {
    const call: Call = { table, ops: [] };
    calls.push(call);
    const builder: Record<string, unknown> = {};
    for (const op of ["select", "in", "is", "not", "gte", "lte", "neq", "or", "upsert", "delete"]) {
      builder[op] = (...args: unknown[]) => {
        call.ops.push([op, args]);
        return builder;
      };
    }
    builder.then = (resolve: (value: unknown) => unknown) =>
      Promise.resolve({ data: null, error: null, ...respond(call) }).then(resolve);
    return builder;
  };
  return { client: { from } as unknown as AdminClient, calls };
}

const has = (call: Call, op: string, first?: unknown) =>
  call.ops.some(([name, args]) => name === op && (first === undefined || args[0] === first));

const devices = [
  { user_id: "u1", endpoint: "https://push.example/a", p256dh: "k1", auth: "a1" },
  { user_id: "u1", endpoint: "https://push.example/b", p256dh: "k2", auth: "a2" },
];
const lesson = {
  id: "e1",
  user_id: "u1",
  title: "Toán cao cấp",
  note: null,
  start_at: vn("2026-12-03T13:00"),
  end_at: vn("2026-12-03T15:00"),
  color: "teal",
  repeat_days: null,
  repeat_until: null,
  remind_before_minutes: 15,
};
const reminderId = `event:e1:${vn("2026-12-03T12:45")}`;

function standardResponses(overrides: Partial<Record<string, unknown>> = {}) {
  return (call: Call) => {
    if (call.table === "push_subscriptions" && has(call, "select")) {
      return { data: overrides.devices ?? devices };
    }
    if (call.table === "push_subscriptions" && has(call, "delete")) return {};
    if (call.table === "profiles") return { data: [{ id: "u1", timezone: "Asia/Ho_Chi_Minh" }] };
    if (call.table === "events" && has(call, "is", "repeat_days")) {
      return { data: overrides.events ?? [lesson] };
    }
    if (call.table === "events") return { data: [] };
    if (call.table === "tasks") return { data: [] };
    if (call.table === "push_deliveries") {
      return { data: overrides.claimed ?? [{ user_id: "u1", reminder_id: reminderId }] };
    }
    return {};
  };
}

let send: ReturnType<typeof vi.fn<SendPush>>;
beforeEach(() => {
  send = vi.fn<SendPush>().mockResolvedValue({ statusCode: 201 });
});

describe("sendDueReminders", () => {
  it("does nothing when no device has push on", async () => {
    const { client, calls } = fakeSupabase(standardResponses({ devices: [] }));
    expect(await sendDueReminders(client, send, NOW)).toEqual({
      due: 0,
      sent: 0,
      failed: 0,
      removed: 0,
    });
    expect(calls.map((c) => c.table)).toEqual(["push_subscriptions"]);
  });

  it("claims a due reminder and pushes it to every device of the user", async () => {
    const { client, calls } = fakeSupabase(standardResponses());
    expect(await sendDueReminders(client, send, NOW)).toEqual({
      due: 1,
      sent: 2,
      failed: 0,
      removed: 0,
    });

    const claim = calls.find((c) => c.table === "push_deliveries")!;
    expect(claim.ops[0]).toEqual([
      "upsert",
      [
        [{ user_id: "u1", reminder_id: reminderId }],
        { onConflict: "user_id,reminder_id", ignoreDuplicates: true },
      ],
    ]);

    expect(send).toHaveBeenCalledTimes(2);
    const [target, payload] = send.mock.calls[0];
    expect(target).toEqual({
      endpoint: "https://push.example/a",
      keys: { p256dh: "k1", auth: "a1" },
    });
    expect(JSON.parse(payload)).toEqual({
      title: "Sắp đến: Toán cao cấp",
      body: "13:00 – 15:00 · bắt đầu sau 15 phút",
      href: "/schedule?week=2026-12-03",
      tag: reminderId,
    });
  });

  it("sends nothing when another run already claimed the reminder", async () => {
    const { client } = fakeSupabase(standardResponses({ claimed: [] }));
    expect(await sendDueReminders(client, send, NOW)).toMatchObject({ due: 1, sent: 0 });
    expect(send).not.toHaveBeenCalled();
  });

  it("only asks the database for reminders that could be due", async () => {
    const { client, calls } = fakeSupabase(standardResponses());
    await sendDueReminders(client, send, NOW);
    const tasks = calls.find((c) => c.table === "tasks")!;
    expect(has(tasks, "neq", "status")).toBe(true);
    expect(has(tasks, "not", "remind_before_minutes")).toBe(true);
    expect(tasks.ops).toContainEqual(["in", ["user_id", ["u1"]]]);
  });

  it("forgets devices the push service says are gone", async () => {
    send.mockImplementation(async (target) => {
      if (target.endpoint.endsWith("/b"))
        throw Object.assign(new Error("Gone"), { statusCode: 410 });
      return { statusCode: 201 };
    });
    const { client, calls } = fakeSupabase(standardResponses());
    expect(await sendDueReminders(client, send, NOW)).toEqual({
      due: 1,
      sent: 1,
      failed: 1,
      removed: 1,
    });
    const removal = calls.find((c) => c.table === "push_subscriptions" && has(c, "delete"))!;
    expect(removal.ops).toContainEqual(["in", ["endpoint", ["https://push.example/b"]]]);
  });

  it("keeps devices after a temporary error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    send.mockRejectedValue(Object.assign(new Error("Busy"), { statusCode: 503 }));
    const { client, calls } = fakeSupabase(standardResponses());
    expect(await sendDueReminders(client, send, NOW)).toMatchObject({ failed: 2, removed: 0 });
    expect(calls.some((c) => c.table === "push_subscriptions" && has(c, "delete"))).toBe(false);
  });

  it("fails loudly when the database can't be read", async () => {
    const { client } = fakeSupabase((call) =>
      call.table === "tasks" ? { error: { message: "boom" } } : standardResponses()(call),
    );
    await expect(sendDueReminders(client, send, NOW)).rejects.toThrow("Could not load reminders");
    expect(send).not.toHaveBeenCalled();
  });

  it("pushes the user's own reminders too (Task 16.1)", async () => {
    const customId = `custom:r1:${vn("2026-12-03T12:45")}`;
    const base = standardResponses({
      events: [],
      claimed: [{ user_id: "u1", reminder_id: customId }],
    });
    const { client, calls } = fakeSupabase((call) => {
      if (call.table === "reminders") {
        return {
          data: [
            {
              id: "r1",
              user_id: "u1",
              title: "Uống nước",
              note: null,
              remind_at: vn("2026-12-01T12:45"),
              repeat: "daily",
              created_at: vn("2026-12-01T08:00"),
            },
          ],
        };
      }
      return base(call);
    });

    expect(await sendDueReminders(client, send, NOW)).toMatchObject({ due: 1, sent: 2 });
    expect(JSON.parse(send.mock.calls[0][1])).toEqual({
      title: "Uống nước",
      body: "Nhắc lúc 12:45",
      href: "/reminders",
      tag: customId,
    });
    const query = calls.find((c) => c.table === "reminders")!;
    expect(has(query, "in", "user_id")).toBe(true);
  });

  it("still sends event reminders when the reminders table can't be read", async () => {
    const base = standardResponses();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { client } = fakeSupabase((call) =>
      call.table === "reminders"
        ? { error: { message: 'relation "public.reminders" does not exist' } }
        : base(call),
    );

    expect(await sendDueReminders(client, send, NOW)).toMatchObject({ due: 1, sent: 2 });
    error.mockRestore();
  });
});
