import { describe, expect, it } from "vitest";

import { firstFieldErrors } from "./auth";
import { taskFormSchema, taskIdSchema, taskStatusSchema } from "./task";

const valid = {
  title: "  Nộp báo cáo  ",
  note: "",
  dueDate: "2026-11-29",
  dueTime: "17:00",
  priority: "high",
};

function errorsOf(input: Record<string, unknown>) {
  const result = taskFormSchema.safeParse(input);
  return result.success ? {} : firstFieldErrors(result.error);
}

describe("taskFormSchema", () => {
  it("accepts valid input, trims the title and empties the note to null", () => {
    expect(taskFormSchema.parse(valid)).toEqual({
      title: "Nộp báo cáo",
      note: null,
      priority: "high",
      due: { date: "2026-11-29", time: "17:00" },
      remindBefore: null,
      repeat: null,
    });
  });

  it("allows no deadline", () => {
    expect(taskFormSchema.parse({ ...valid, dueDate: "", dueTime: "" }).due).toBeNull();
  });

  it("uses 23:59 when a date is given without a time", () => {
    expect(taskFormSchema.parse({ ...valid, dueTime: "" }).due).toEqual({
      date: "2026-11-29",
      time: "23:59",
    });
  });

  it("requires a title", () => {
    expect(errorsOf({ ...valid, title: "  " })).toEqual({ title: "Vui lòng nhập tên việc." });
  });

  it("asks for a date when only a time is given", () => {
    expect(errorsOf({ ...valid, dueDate: "" })).toEqual({
      dueDate: "Chọn ngày cho hạn chót (hoặc xóa giờ).",
    });
  });

  it("rejects an invalid date or time", () => {
    expect(errorsOf({ ...valid, dueDate: "2026-02-30" })).toEqual({
      dueDate: "Ngày không hợp lệ.",
    });
    expect(errorsOf({ ...valid, dueTime: "24:00" })).toEqual({ dueTime: "Giờ không hợp lệ." });
  });

  it("stores a reminder when the task has a deadline", () => {
    expect(taskFormSchema.parse({ ...valid, remindBefore: "60" }).remindBefore).toBe(60);
  });

  it("needs a deadline for a reminder", () => {
    expect(errorsOf({ ...valid, dueDate: "", dueTime: "", remindBefore: "15" })).toEqual({
      remindBefore: "Cần có hạn chót để nhắc. Chọn ngày hạn hoặc tắt nhắc.",
    });
  });

  it("only allows the three priorities", () => {
    expect(errorsOf({ ...valid, priority: "urgent" })).toEqual({
      priority: "Vui lòng chọn độ ưu tiên.",
    });
  });
});

describe("taskIdSchema / taskStatusSchema", () => {
  it("accepts a UUID and rejects anything else", () => {
    expect(taskIdSchema.safeParse("8b0f6d4e-3c2a-4f1b-9a7e-1d2c3b4a5f60").success).toBe(true);
    expect(taskIdSchema.safeParse("1 or 1=1").success).toBe(false);
  });

  it("only allows the three statuses", () => {
    expect(taskStatusSchema.safeParse("doing").success).toBe(true);
    expect(taskStatusSchema.safeParse("archived").success).toBe(false);
  });
});

describe("taskFormSchema repeat", () => {
  it("is null when not chosen", () => {
    expect(taskFormSchema.parse(valid).repeat).toBeNull();
    expect(taskFormSchema.parse({ ...valid, repeat: "" }).repeat).toBeNull();
  });

  it("accepts the four kinds", () => {
    for (const repeat of ["daily", "weekdays", "weekly", "monthly"]) {
      expect(taskFormSchema.parse({ ...valid, repeat }).repeat).toBe(repeat);
    }
  });

  it("rejects anything else", () => {
    expect(errorsOf({ ...valid, repeat: "yearly" })).toEqual({
      repeat: "Kiểu lặp lại không hợp lệ.",
    });
  });

  it("needs a deadline", () => {
    expect(errorsOf({ ...valid, dueDate: "", dueTime: "", repeat: "daily" })).toEqual({
      repeat: "Việc lặp lại cần có hạn chót.",
    });
  });
});
