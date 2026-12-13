import { describe, expect, it } from "vitest";

import { reminderFormSchema } from "./reminder";

const valid = { title: " Uống nước ", date: "2026-12-09", time: "15:00", repeat: "", note: "" };

describe("reminderFormSchema", () => {
  it("trims the title and turns empty repeat / note into null", () => {
    expect(reminderFormSchema.parse(valid)).toEqual({
      title: "Uống nước",
      date: "2026-12-09",
      time: "15:00",
      repeat: null,
      note: null,
    });
  });

  it("accepts every repeat choice", () => {
    for (const repeat of ["daily", "weekdays", "weekly"]) {
      expect(reminderFormSchema.parse({ ...valid, repeat }).repeat).toBe(repeat);
    }
  });

  it("explains each wrong field in Vietnamese", () => {
    const result = reminderFormSchema.safeParse({
      title: "  ",
      date: "2026-02-30",
      time: "25:00",
      repeat: "monthly",
      note: "x".repeat(1001),
    });
    expect(result.success).toBe(false);
    const messages = result.error!.issues.map(
      (issue) => `${String(issue.path[0])}: ${issue.message}`,
    );
    expect(messages).toEqual([
      "title: Vui lòng nhập nội dung nhắc.",
      "date: Ngày không hợp lệ.",
      "time: Giờ không hợp lệ.",
      "repeat: Kiểu lặp không hợp lệ.",
      "note: Ghi chú tối đa 1000 ký tự.",
    ]);
  });
});
