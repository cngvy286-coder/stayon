import { describe, expect, it } from "vitest";

import { firstFieldErrors } from "./auth";
import { blockRuleFormSchema, blockRuleIdSchema } from "./blockRule";

const valid = {
  domain: "https://www.Facebook.com/home",
  days: "5,1,3,2,4,1",
  startTime: "08:00",
  endTime: "11:30",
};

function errorsOf(input: Record<string, unknown>) {
  const result = blockRuleFormSchema.safeParse(input);
  return result.success ? {} : firstFieldErrors(result.error);
}

describe("blockRuleFormSchema", () => {
  it("normalises the domain and sorts / de-duplicates weekdays", () => {
    expect(blockRuleFormSchema.parse(valid)).toEqual({
      domain: "facebook.com",
      days: [1, 2, 3, 4, 5],
      startTime: "08:00",
      endTime: "11:30",
    });
  });

  it("allows a window that crosses midnight", () => {
    expect(
      blockRuleFormSchema.safeParse({ ...valid, startTime: "22:00", endTime: "01:00" }).success,
    ).toBe(true);
  });

  it("rejects an invalid domain", () => {
    expect(errorsOf({ ...valid, domain: "facebook" })).toEqual({
      domain: "Tên miền không hợp lệ. Ví dụ: facebook.com",
    });
  });

  it("requires at least one weekday", () => {
    expect(errorsOf({ ...valid, days: "" })).toEqual({ days: "Chọn ít nhất một thứ." });
  });

  it("rejects an empty window", () => {
    expect(errorsOf({ ...valid, endTime: "08:00" })).toEqual({
      endTime: "Giờ kết thúc phải khác giờ bắt đầu.",
    });
  });

  it("rejects malformed times and weekdays", () => {
    expect(errorsOf({ ...valid, startTime: "8h" })).toEqual({ startTime: "Giờ không hợp lệ." });
    expect(errorsOf({ ...valid, days: "0,9" })).toEqual({ days: "Thứ không hợp lệ." });
  });

  it("checks ids are UUIDs", () => {
    expect(blockRuleIdSchema.safeParse("8b0f6d4e-3c2a-4f1b-9a7e-1d2c3b4a5f60").success).toBe(true);
    expect(blockRuleIdSchema.safeParse("1").success).toBe(false);
  });
});
