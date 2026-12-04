import { beforeEach, describe, expect, it, vi } from "vitest";

import { recordFocusSession } from "./actions";

const { insert, from } = vi.hoisted(() => {
  const insert = vi.fn();
  return { insert, from: vi.fn(() => ({ insert })) };
});
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/data/events", () => ({ getUserTimezone: async () => "Asia/Ho_Chi_Minh" }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from }) }));

const taskId = "8b0f6d4e-3c2a-4f1b-9a7e-1d2c3b4a5f60";

beforeEach(() => {
  insert.mockReset().mockResolvedValue({ error: null });
  from.mockClear();
});

describe("recordFocusSession", () => {
  it("saves the task and the minutes; the database sets the rest", async () => {
    expect(await recordFocusSession(taskId, 25)).toEqual({ ok: true });
    expect(from).toHaveBeenCalledWith("focus_sessions");
    expect(insert).toHaveBeenCalledWith({ task_id: taskId, minutes: 25 });
  });

  it("refuses odd input without touching the database", async () => {
    expect((await recordFocusSession("abc", 25)).ok).toBe(false);
    expect((await recordFocusSession(taskId, 0)).ok).toBe(false);
    expect((await recordFocusSession(taskId, 91)).ok).toBe(false);
    expect(from).not.toHaveBeenCalled();
  });

  it("reports a failed save in Vietnamese", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    insert.mockResolvedValue({ error: { code: "42501", message: "rls" } });
    expect(await recordFocusSession(taskId, 25)).toEqual({
      ok: false,
      message: "Chưa lưu được phiên tập trung này vào Thống kê.",
    });
  });
});
