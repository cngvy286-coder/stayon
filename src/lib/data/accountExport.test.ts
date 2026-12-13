import { describe, expect, it, vi } from "vitest";

import { buildAccountExport, exportFileName } from "./accountExport";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

type Answer = { data: unknown; error: unknown } | "throw";

/** A fake Supabase client: each table answers with its own rows; records the columns asked for. */
function fakeClient(answers: Record<string, Answer> = {}) {
  const selected: Record<string, string> = {};
  const answer = (table: string) => {
    const value = answers[table] ?? { data: [], error: null };
    return value === "throw" ? Promise.reject(new Error("network")) : Promise.resolve(value);
  };
  const from = vi.fn((table: string) => ({
    select: (columns: string) => {
      selected[table] = columns;
      return {
        order: () => answer(table),
        eq: () => ({ maybeSingle: () => answer(table) }),
      };
    },
  }));
  return { client: { from } as never, selected };
}

const NOW = new Date("2026-12-08T13:00:00.000Z");

describe("buildAccountExport", () => {
  it("collects every section with a summary", async () => {
    const { client } = fakeClient({
      profiles: { data: { display_name: "Vy", timezone: "Asia/Ho_Chi_Minh" }, error: null },
      events: { data: [{ id: "e1", title: "Đi học" }], error: null },
      tasks: { data: [{ id: "t1" }, { id: "t2" }], error: null },
    });

    const result = await buildAccountExport(client, "user-1", NOW);

    expect(result).toMatchObject({
      app: "STAYON",
      exportedAt: "2026-12-08T13:00:00.000Z",
      profile: { display_name: "Vy" },
      events: [{ id: "e1", title: "Đi học" }],
      unavailable: [],
    });
    expect(result.tasks).toHaveLength(2);
    expect(result.summary).toEqual({
      Lịch: 1,
      "Công việc": 2,
      "Việc con": 0,
      "Luật chặn web": 0,
      "Phiên tập trung": 0,
      "Nhắc nhở riêng": 0,
      "Thiết bị nhận thông báo": 0,
    });
  });

  it("never asks for secrets: no *, no push keys, no calendar feed token", async () => {
    const { client, selected } = fakeClient();
    await buildAccountExport(client, "user-1", NOW);

    const all = Object.values(selected).join(", ");
    expect(all).not.toContain("*");
    for (const secret of ["endpoint", "p256dh", "auth", "token"]) {
      expect(all.split(/,\s*/)).not.toContain(secret);
    }
    expect(selected.push_subscriptions).toBe("user_agent, created_at");
    expect(Object.keys(selected)).not.toContain("calendar_feeds");
    expect(Object.keys(selected)).not.toContain("push_deliveries");
  });

  it("leaves a failing section empty and names it instead of failing the whole file", async () => {
    const { client } = fakeClient({
      focus_sessions: { data: null, error: { code: "PGRST205" } },
      task_steps: "throw",
      profiles: "throw",
    });

    const result = await buildAccountExport(client, "user-1", NOW);

    expect(result.focusSessions).toEqual([]);
    expect(result.taskSteps).toEqual([]);
    expect(result.profile).toBeNull();
    expect(result.unavailable).toEqual(["Việc con", "Phiên tập trung"]);
  });
});

describe("exportFileName", () => {
  it("uses the date in the user's time zone", () => {
    // 20:00 on 08/12 UTC is already 09/12 in Vietnam.
    expect(exportFileName(new Date("2026-12-08T20:00:00Z"), "Asia/Ho_Chi_Minh")).toBe(
      "stayon-du-lieu-2026-12-09.json",
    );
  });
});
