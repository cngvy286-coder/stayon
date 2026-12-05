import { beforeEach, describe, expect, it, vi } from "vitest";

import { createCalendarFeed, deleteCalendarFeed } from "./actions";

const { from, refresh } = vi.hoisted(() => ({ from: vi.fn(), refresh: vi.fn() }));

vi.mock("next/cache", () => ({ refresh }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ origin: "https://stayon-vert.vercel.app" }),
}));
vi.mock("@/lib/data/events", () => ({
  requireUser: async () => ({ supabase: { from }, userId: "u1" }),
}));
vi.mock("@/lib/supabase/verifyPassword", () => ({ verifyPassword: vi.fn() }));

/** A fake calendar_feeds table: records what was written. */
function fakeTable({
  existing = false,
  updateError = null,
  insertError = null,
  deleteError = null,
}: {
  existing?: boolean;
  updateError?: { code: string; message: string } | null;
  insertError?: { code: string; message: string } | null;
  deleteError?: { code: string; message: string } | null;
} = {}) {
  const calls = {
    update: vi.fn(),
    insert: vi.fn(async () => ({ error: insertError })),
    eq: vi.fn(),
    deleteEq: vi.fn(async () => ({ error: deleteError })),
  };
  from.mockReturnValue({
    update: (values: unknown) => {
      calls.update(values);
      return {
        eq: (column: string, value: string) => {
          calls.eq(column, value);
          return {
            select: async () => ({
              data: updateError ? null : existing ? [{ user_id: "u1" }] : [],
              error: updateError,
            }),
          };
        },
      };
    },
    insert: calls.insert,
    delete: () => ({ eq: calls.deleteEq }),
  });
  return calls;
}

const TOKEN_URL =
  /^https:\/\/stayon-vert\.vercel\.app\/api\/calendar\/feed\/[A-Za-z0-9_-]{43}\.ics$/;

beforeEach(() => {
  from.mockReset();
  refresh.mockReset();
});

describe("createCalendarFeed", () => {
  it("saves only the hash of a new token and returns the link once", async () => {
    const calls = fakeTable();
    const result = await createCalendarFeed();

    expect(result.ok).toBe(true);
    const url = result.ok ? result.url : "";
    expect(url).toMatch(TOKEN_URL);
    const token = url!.split("/").pop()!.replace(".ics", "");

    const saved = (calls.insert.mock.calls[0] as unknown as [{ token_hash: string }])[0];
    expect(saved.token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(saved)).not.toContain(token);
    expect(calls.eq).toHaveBeenCalledWith("user_id", "u1");
    expect(refresh).toHaveBeenCalled();
  });

  it("replaces the existing link instead of adding a second one", async () => {
    const calls = fakeTable({ existing: true });
    expect((await createCalendarFeed()).ok).toBe(true);
    expect(calls.update).toHaveBeenCalledWith({
      token_hash: expect.stringMatching(/^[0-9a-f]{64}$/),
    });
    expect(calls.insert).not.toHaveBeenCalled();
  });

  it("gives a new link every time", async () => {
    fakeTable({ existing: true });
    const first = await createCalendarFeed();
    const second = await createCalendarFeed();
    expect(first.ok && second.ok && first.url !== second.url).toBe(true);
  });

  it("reports a Vietnamese error and no link when saving fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fakeTable({ insertError: { code: "42501", message: "denied" } });
    expect(await createCalendarFeed()).toEqual({
      ok: false,
      message: "Không lưu được link đồng bộ. Vui lòng thử lại.",
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("deleteCalendarFeed", () => {
  it("deletes the user's link", async () => {
    const calls = fakeTable({ existing: true });
    expect(await deleteCalendarFeed()).toEqual({ ok: true });
    expect(calls.deleteEq).toHaveBeenCalledWith("user_id", "u1");
    expect(refresh).toHaveBeenCalled();
  });

  it("reports a Vietnamese error when it fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fakeTable({ deleteError: { code: "x", message: "boom" } });
    expect(await deleteCalendarFeed()).toEqual({
      ok: false,
      message: "Không tắt được link đồng bộ. Vui lòng thử lại.",
    });
  });
});
