import { describe, expect, it } from "vitest";

import { focusSessionSchema } from "./focusSession";

const taskId = "3f1c2a7e-8b4d-4c6e-9a1f-2b3c4d5e6f70";

describe("focusSessionSchema", () => {
  it("accepts 1 to 90 whole minutes on a task", () => {
    expect(focusSessionSchema.safeParse({ taskId, minutes: 25 }).success).toBe(true);
    expect(focusSessionSchema.safeParse({ taskId, minutes: 1 }).success).toBe(true);
    expect(focusSessionSchema.safeParse({ taskId, minutes: 90 }).success).toBe(true);
  });

  it("rejects other lengths", () => {
    for (const minutes of [0, 91, 2.5, Number.NaN]) {
      expect(focusSessionSchema.safeParse({ taskId, minutes }).success).toBe(false);
    }
  });

  it("needs a real task id", () => {
    expect(focusSessionSchema.safeParse({ taskId: "abc", minutes: 25 }).success).toBe(false);
  });
});
