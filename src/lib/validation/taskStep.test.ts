import { describe, expect, it } from "vitest";

import { addTaskStepSchema, taskStepIdSchema } from "./taskStep";

const taskId = "8b0f6d4e-3c2a-4f1b-9a7e-1d2c3b4a5f60";

describe("addTaskStepSchema", () => {
  it("trims the text", () => {
    expect(addTaskStepSchema.parse({ taskId, title: "  Viết dàn ý  " })).toEqual({
      taskId,
      title: "Viết dàn ý",
    });
  });

  it("refuses an empty or too long step", () => {
    const empty = addTaskStepSchema.safeParse({ taskId, title: "   " });
    expect(empty.success).toBe(false);
    expect(empty.error?.issues[0]?.message).toBe("Vui lòng nhập nội dung bước.");

    expect(addTaskStepSchema.safeParse({ taskId, title: "x".repeat(200) }).success).toBe(true);
    const long = addTaskStepSchema.safeParse({ taskId, title: "x".repeat(201) });
    expect(long.error?.issues[0]?.message).toBe("Mỗi bước tối đa 200 ký tự.");
  });

  it("needs a real task id", () => {
    expect(addTaskStepSchema.safeParse({ taskId: "abc", title: "Bước" }).success).toBe(false);
    expect(taskStepIdSchema.safeParse("abc").success).toBe(false);
    expect(taskStepIdSchema.safeParse(taskId).success).toBe(true);
  });
});
