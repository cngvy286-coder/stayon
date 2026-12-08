import { describe, expect, it, vi } from "vitest";

import { readOnboarding } from "./onboarding";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

type Answer = { data: unknown[] | null; error: unknown } | "throw";

/** A fake Supabase client: each table answers with its own rows / error. */
function fakeClient(answers: Record<string, Answer>) {
  const calls: string[] = [];
  const from = vi.fn((table: string) => ({
    select: (columns: string) => ({
      limit: (n: number) => {
        calls.push(`${table}:${columns}:${n}`);
        const answer = answers[table] ?? { data: [], error: null };
        return answer === "throw" ? Promise.reject(new Error("network")) : Promise.resolve(answer);
      },
    }),
  }));
  return { client: { from } as never, calls };
}

describe("readOnboarding", () => {
  it("is done for tables that have a row, reading at most one id each", async () => {
    const { client, calls } = fakeClient({
      events: { data: [{ id: "e1" }], error: null },
      tasks: { data: [], error: null },
      focus_sessions: { data: [{ id: "f1" }], error: null },
    });

    await expect(readOnboarding(client)).resolves.toEqual({
      hasEvent: true,
      hasTask: false,
      hasFocusSession: true,
    });
    expect(calls.sort()).toEqual(["events:id:1", "focus_sessions:id:1", "tasks:id:1"]);
  });

  it("treats errors and failed requests as not done instead of throwing", async () => {
    const { client } = fakeClient({
      events: { data: null, error: { code: "PGRST205", message: "missing" } },
      tasks: "throw",
      focus_sessions: { data: null, error: null },
    });

    await expect(readOnboarding(client)).resolves.toEqual({
      hasEvent: false,
      hasTask: false,
      hasFocusSession: false,
    });
  });
});
