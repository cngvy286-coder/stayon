import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  addTaskStep,
  createTask,
  deleteTaskStep,
  recordFocusSession,
  toggleTaskStep,
  updateTask,
} from "./actions";

const { insert, update, remove, eq, select, from } = vi.hoisted(() => {
  const select = vi.fn();
  const eq = vi.fn(() => ({ select }));
  const insert = vi.fn();
  const update = vi.fn(() => ({ eq }));
  const remove = vi.fn(() => ({ eq }));
  return {
    insert,
    update,
    remove,
    eq,
    select,
    from: vi.fn(() => ({ insert, update, delete: remove })),
  };
});
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/data/events", () => ({ getUserTimezone: async () => "Asia/Ho_Chi_Minh" }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from }) }));

const taskId = "8b0f6d4e-3c2a-4f1b-9a7e-1d2c3b4a5f60";

const stepId = "00000000-0000-4000-8000-000000000001";

beforeEach(() => {
  insert.mockReset().mockResolvedValue({ error: null });
  select.mockReset().mockResolvedValue({ data: [{ id: stepId }], error: null });
  for (const fn of [from, update, remove, eq]) fn.mockClear();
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

describe("addTaskStep", () => {
  it("sends only the task and the trimmed text; the database numbers the step", async () => {
    expect(await addTaskStep(taskId, "  Viết dàn ý ")).toEqual({ ok: true });
    expect(from).toHaveBeenCalledWith("task_steps");
    expect(insert).toHaveBeenCalledWith({ task_id: taskId, title: "Viết dàn ý" });
  });

  it("refuses an empty step or a bad task id without touching the database", async () => {
    expect(await addTaskStep(taskId, "  ")).toEqual({
      ok: false,
      message: "Vui lòng nhập nội dung bước.",
    });
    expect((await addTaskStep("abc", "Bước")).ok).toBe(false);
    expect(from).not.toHaveBeenCalled();
  });

  it("explains the 20-step limit", async () => {
    insert.mockResolvedValue({
      error: { code: "23514", message: "task_steps_limit: a task can have at most 20 steps" },
    });
    expect(await addTaskStep(taskId, "Bước 21")).toEqual({
      ok: false,
      message: "Mỗi việc có tối đa 20 bước.",
    });
  });

  it("treats someone else's task as not found", async () => {
    insert.mockResolvedValue({ error: { code: "42501", message: "row-level security" } });
    expect(await addTaskStep(taskId, "Bước")).toEqual({
      ok: false,
      message: "Không tìm thấy việc này. Có thể việc đã bị xóa.",
    });
  });
});

describe("toggleTaskStep / deleteTaskStep", () => {
  it("updates only the done column of that step", async () => {
    expect(await toggleTaskStep(stepId, true)).toEqual({ ok: true });
    expect(update).toHaveBeenCalledWith({ done: true });
    expect(eq).toHaveBeenCalledWith("id", stepId);
  });

  it("deletes the step", async () => {
    expect(await deleteTaskStep(stepId)).toEqual({ ok: true });
    expect(remove).toHaveBeenCalled();
    expect(eq).toHaveBeenCalledWith("id", stepId);
  });

  it("reports a missing step (deleted or not the user's)", async () => {
    select.mockResolvedValue({ data: [], error: null });
    const missing = { ok: false, message: "Không tìm thấy bước này. Có thể bước đã bị xóa." };
    expect(await toggleTaskStep(stepId, false)).toEqual(missing);
    expect(await deleteTaskStep(stepId)).toEqual(missing);
  });

  it("refuses a bad id without touching the database", async () => {
    expect((await toggleTaskStep("abc", true)).ok).toBe(false);
    expect((await deleteTaskStep("abc")).ok).toBe(false);
    expect(from).not.toHaveBeenCalled();
  });
});

describe("createTask / updateTask repeat", () => {
  const form = (fields: Record<string, string>) => {
    const data = new FormData();
    for (const [key, value] of Object.entries(fields)) data.set(key, value);
    return data;
  };
  const fields = {
    title: "Tập thể dục",
    note: "",
    dueDate: "2026-12-04",
    dueTime: "18:00",
    priority: "medium",
    remindBefore: "",
    repeat: "daily",
  };

  it("saves the repeat with the task", async () => {
    expect(await createTask({ status: "idle" }, form(fields))).toEqual({ status: "success" });
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ repeat: "daily", due_at: "2026-12-04T11:00:00.000Z" }),
    );
  });

  it("turns repeat off with an empty choice", async () => {
    expect(await updateTask(taskId, { status: "idle" }, form({ ...fields, repeat: "" }))).toEqual({
      status: "success",
    });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ repeat: null }));
  });

  it("refuses a repeating task without a deadline", async () => {
    const state = await createTask(
      { status: "idle" },
      form({ ...fields, dueDate: "", dueTime: "" }),
    );
    expect(state.fieldErrors).toEqual({ repeat: "Việc lặp lại cần có hạn chót." });
    expect(insert).not.toHaveBeenCalled();
  });
});
