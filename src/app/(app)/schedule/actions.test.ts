import { beforeEach, describe, expect, it, vi } from "vitest";

import { moveEvent } from "./actions";

const { maybeSingle, readEq, select, updateSelect, updateEq, update, from } = vi.hoisted(() => {
  const maybeSingle = vi.fn();
  const readEq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq: readEq }));
  const updateSelect = vi.fn();
  const updateEq = vi.fn(() => ({ select: updateSelect }));
  const update = vi.fn(() => ({ eq: updateEq }));
  return {
    maybeSingle,
    readEq,
    select,
    updateSelect,
    updateEq,
    update,
    from: vi.fn(() => ({ select, update })),
  };
});
const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/cache", () => ({ refresh }));
vi.mock("@/lib/data/events", () => ({ getUserTimezone: async () => "Asia/Ho_Chi_Minh" }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from }) }));

const id = "8b0f6d4e-3c2a-4f1b-9a7e-1d2c3b4a5f60";
// 10:00 – 11:30 on 28/11/2026 in Vietnam (UTC+7).
const oneOff = {
  start_at: "2026-11-28T03:00:00+00:00",
  end_at: "2026-11-28T04:30:00+00:00",
  repeat_days: null,
};

beforeEach(() => {
  maybeSingle.mockReset().mockResolvedValue({ data: oneOff, error: null });
  updateSelect.mockReset().mockResolvedValue({ data: [{ id }], error: null });
  for (const fn of [from, select, readEq, update, updateEq, refresh]) fn.mockClear();
});

describe("moveEvent", () => {
  it("saves the new day and times, read in the user's timezone", async () => {
    const result = await moveEvent(id, { date: "2026-11-30", startMinutes: 555, endMinutes: 645 });

    expect(result).toEqual({ ok: true });
    expect(from).toHaveBeenCalledWith("events");
    expect(update).toHaveBeenCalledWith({
      start_at: "2026-11-30T02:15:00.000Z", // 09:15 in Vietnam
      end_at: "2026-11-30T03:45:00.000Z", // 10:45
    });
    expect(updateEq).toHaveBeenCalledWith("id", id);
    expect(refresh).toHaveBeenCalled();
  });

  it("keeps a repeating series on its first date and changes only the times", async () => {
    maybeSingle.mockResolvedValue({ data: { ...oneOff, repeat_days: [1, 6] }, error: null });

    await moveEvent(id, { date: "2026-11-30", startMinutes: 480, endMinutes: 570 });

    expect(update).toHaveBeenCalledWith({
      start_at: "2026-11-28T01:00:00.000Z", // 08:00 on the series' first day
      end_at: "2026-11-28T02:30:00.000Z",
    });
  });

  it("refuses odd input without touching the database", async () => {
    expect(
      (await moveEvent("abc", { date: "2026-11-30", startMinutes: 0, endMinutes: 60 })).ok,
    ).toBe(false);
    for (const input of [
      null,
      { date: "30/11", startMinutes: 0, endMinutes: 60 },
      { date: "2026-11-30", startMinutes: 600, endMinutes: 610 },
      { date: "2026-11-30", startMinutes: 600, endMinutes: 1440 },
      { date: "2026-11-30", startMinutes: 1.5, endMinutes: 60 },
    ]) {
      expect(await moveEvent(id, input)).toEqual({
        ok: false,
        message: "Giờ mới không hợp lệ. Vui lòng thử lại.",
      });
    }
    expect(from).not.toHaveBeenCalled();
  });

  it("does not move an event that runs past midnight", async () => {
    maybeSingle.mockResolvedValue({
      data: { ...oneOff, end_at: "2026-11-28T18:00:00+00:00" }, // 01:00 the next day
      error: null,
    });

    const result = await moveEvent(id, { date: "2026-11-28", startMinutes: 600, endMinutes: 660 });

    expect(result.ok).toBe(false);
    expect(update).not.toHaveBeenCalled();
  });

  it("reports an event that is gone or belongs to someone else", async () => {
    maybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await moveEvent(id, { date: "2026-11-28", startMinutes: 600, endMinutes: 660 })).toEqual(
      {
        ok: false,
        message: "Không tìm thấy lịch này. Có thể lịch đã bị xóa.",
      },
    );
    expect(update).not.toHaveBeenCalled();
  });

  it("reports a failed save in Vietnamese", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    updateSelect.mockResolvedValue({ data: null, error: { code: "42501", message: "rls" } });

    expect(await moveEvent(id, { date: "2026-11-28", startMinutes: 600, endMinutes: 660 })).toEqual(
      {
        ok: false,
        message: "Không lưu được thay đổi. Vui lòng thử lại.",
      },
    );
    expect(refresh).not.toHaveBeenCalled();
  });
});
