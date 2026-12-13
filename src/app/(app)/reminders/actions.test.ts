import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createReminder, deleteReminder, updateReminder } from "./actions";

const { insert, update, updateEq, updateSelect, del, deleteEq, deleteSelect, from, refresh } =
  vi.hoisted(() => {
    const insert = vi.fn();
    const updateSelect = vi.fn();
    const updateEq = vi.fn(() => ({ select: updateSelect }));
    const update = vi.fn(() => ({ eq: updateEq }));
    const deleteSelect = vi.fn();
    const deleteEq = vi.fn(() => ({ select: deleteSelect }));
    const del = vi.fn(() => ({ eq: deleteEq }));
    return {
      insert,
      update,
      updateEq,
      updateSelect,
      del,
      deleteEq,
      deleteSelect,
      from: vi.fn(() => ({ insert, update, delete: del })),
      refresh: vi.fn(),
    };
  });
vi.mock("next/cache", () => ({ refresh }));
vi.mock("@/lib/data/events", () => ({ getUserTimezone: async () => "Asia/Ho_Chi_Minh" }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from }) }));

const id = "8b0f6d4e-3c2a-4f1b-9a7e-1d2c3b4a5f60";
const IDLE = { status: "idle" } as const;

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const fields = { title: "Uống nước", date: "2026-12-09", time: "15:00", repeat: "", note: "" };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-09T09:00:00+07:00"));
  insert.mockReset().mockResolvedValue({ error: null });
  updateSelect.mockReset().mockResolvedValue({ data: [{ id }], error: null });
  deleteSelect.mockReset().mockResolvedValue({ data: [{ id }], error: null });
  for (const fn of [from, update, updateEq, del, deleteEq, refresh]) fn.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createReminder", () => {
  it("saves the time read in the user's timezone", async () => {
    const result = await createReminder(IDLE, form({ ...fields, repeat: "daily", note: "Cốc to" }));

    expect(result).toEqual({ status: "success" });
    expect(from).toHaveBeenCalledWith("reminders");
    expect(insert).toHaveBeenCalledWith({
      title: "Uống nước",
      note: "Cốc to",
      repeat: "daily",
      remind_at: "2026-12-09T08:00:00.000Z", // 15:00 in Vietnam
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("refuses a one-off reminder in the past, keeping what was typed", async () => {
    const result = await createReminder(IDLE, form({ ...fields, time: "08:00" }));

    expect(result.status).toBe("error");
    expect(result.fieldErrors?.time).toBe("Thời gian này đã qua. Chọn một lúc sau bây giờ.");
    expect(result.values?.title).toBe("Uống nước");
    expect(insert).not.toHaveBeenCalled();
  });

  it("allows a repeating reminder that started in the past", async () => {
    const result = await createReminder(
      IDLE,
      form({ ...fields, time: "08:00", repeat: "weekdays" }),
    );
    expect(result.status).toBe("success");
  });

  it("shows field errors without touching the database", async () => {
    const result = await createReminder(IDLE, form({ ...fields, title: "" }));

    expect(result.fieldErrors?.title).toBe("Vui lòng nhập nội dung nhắc.");
    expect(from).not.toHaveBeenCalled();
  });

  it("reports a database error", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    insert.mockResolvedValue({ error: { code: "42P01", message: "missing" } });

    const result = await createReminder(IDLE, form(fields));
    expect(result).toMatchObject({
      status: "error",
      message: "Không lưu được nhắc nhở. Vui lòng thử lại.",
    });
    error.mockRestore();
  });
});

describe("updateReminder", () => {
  it("updates the user's own reminder by id", async () => {
    const result = await updateReminder(id, IDLE, form({ ...fields, time: "16:30" }));

    expect(result).toEqual({ status: "success" });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ remind_at: "2026-12-09T09:30:00.000Z" }),
    );
    expect(updateEq).toHaveBeenCalledWith("id", id);
  });

  it("says when the reminder is gone (or not the user's)", async () => {
    updateSelect.mockResolvedValue({ data: [], error: null });
    const result = await updateReminder(id, IDLE, form(fields));
    expect(result.message).toBe("Không tìm thấy nhắc nhở này. Có thể nó đã bị xóa.");
  });

  it("rejects a malformed id", async () => {
    const result = await updateReminder("nope", IDLE, form(fields));
    expect(result.status).toBe("error");
    expect(from).not.toHaveBeenCalled();
  });
});

describe("deleteReminder", () => {
  it("deletes by id", async () => {
    expect(await deleteReminder(id)).toEqual({ ok: true });
    expect(deleteEq).toHaveBeenCalledWith("id", id);
    expect(refresh).toHaveBeenCalled();
  });

  it("fails for an unknown or malformed id", async () => {
    deleteSelect.mockResolvedValue({ data: [], error: null });
    expect(await deleteReminder(id)).toMatchObject({ ok: false });
    expect(await deleteReminder("nope")).toMatchObject({ ok: false });
  });
});
