import { describe, expect, it, vi } from "vitest";

import { runSystemCheck } from "./systemCheck";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

type PgError = { code?: string; message?: string } | null;

/** A fake Supabase client: `errors` maps "table:columns" or "rpc:name" to the error returned. */
function fakeClient(errors: Record<string, PgError | "throw"> = {}) {
  const answer = (key: string) => {
    const error = errors[key] ?? null;
    if (error === "throw") return Promise.reject(new Error("network"));
    return Promise.resolve({ data: null, error });
  };
  const limit = vi.fn();
  const from = vi.fn((table: string) => ({
    select: (columns: string) => ({
      limit: (n: number) => {
        limit(n);
        return answer(`${table}:${columns}`);
      },
    }),
  }));
  const rpc = vi.fn((name: string) => answer(`rpc:${name}`));
  return { client: { from, rpc } as never, from, rpc, limit };
}

const FULL_ENV = {
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: "public-key-value",
  VAPID_PRIVATE_KEY: "private-key-value",
  SUPABASE_SECRET_KEY: "sb_secret_value",
  CRON_SECRET: "cron-secret-value",
};

const item = (result: Awaited<ReturnType<typeof runSystemCheck>>, id: string) =>
  result.groups.flatMap((group) => group.items).find((entry) => entry.id === id)!;

describe("runSystemCheck", () => {
  it("is all ready when every table, column and function exists and push is configured", async () => {
    const { client, limit, rpc } = fakeClient();
    const result = await runSystemCheck(client, FULL_ENV);

    expect(result.problems).toBe(0);
    expect(result.groups.map((group) => group.title)).toEqual([
      "Database (migration)",
      "Thông báo đẩy",
      "Tự kiểm tay",
    ]);
    expect(result.groups[0].items.every((entry) => entry.status === "ok")).toBe(true);
    expect(item(result, "push-env").status).toBe("ok");
    expect(result.groups[2].items.every((entry) => entry.status === "manual")).toBe(true);
    // Never reads rows: every query asks for zero.
    expect(limit.mock.calls.every(([n]) => n === 0)).toBe(true);
    expect(rpc).toHaveBeenCalledWith("calendar_feed", { p_token: "" });
  });

  it("names the migration to run when a table or column is missing", async () => {
    const { client } = fakeClient({
      "tasks:repeat, series_id": { code: "42703", message: "column tasks.repeat does not exist" },
      "task_steps:id": {
        code: "PGRST205",
        message: "Could not find the table 'public.task_steps'",
      },
      "rpc:calendar_feed": { code: "PGRST202", message: "Could not find the function" },
    });
    const result = await runSystemCheck(client, FULL_ENV);

    expect(result.problems).toBe(3);
    expect(item(result, "task-repeat")).toMatchObject({ status: "missing" });
    expect(item(result, "task-repeat").fix).toContain(
      "supabase/migrations/20261204170000_add_task_repeat.sql",
    );
    expect(item(result, "task-steps").status).toBe("missing");
    expect(item(result, "calendar-feed").status).toBe("missing");
    expect(item(result, "tasks").status).toBe("ok");
  });

  it("says it could not tell on other errors or a network failure", async () => {
    const { client } = fakeClient({
      "events:id, start_at, end_at": { code: "57014", message: "timeout" },
      "block_rules:id": "throw",
    });
    const result = await runSystemCheck(client, FULL_ENV);

    expect(item(result, "events").status).toBe("unknown");
    expect(item(result, "block-rules").status).toBe("unknown");
    expect(item(result, "block-rules").fix).toContain("Tải lại trang");
    expect(result.problems).toBe(2);
  });

  it("lists missing push variable names but never any value", async () => {
    const { client } = fakeClient();
    const result = await runSystemCheck(client, {
      ...FULL_ENV,
      VAPID_PRIVATE_KEY: "",
      CRON_SECRET: undefined,
    });

    const push = item(result, "push-env");
    expect(push.status).toBe("missing");
    expect(push.fix).toContain("VAPID_PRIVATE_KEY, CRON_SECRET");
    expect(result.problems).toBe(1);
    const shown = JSON.stringify(result);
    for (const value of Object.values(FULL_ENV)) expect(shown).not.toContain(value);
  });
});
