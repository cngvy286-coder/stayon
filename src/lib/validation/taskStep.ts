import { z } from "zod";

import { taskIdSchema } from "./task";

/** Most steps one task can have; the database enforces the same limit (Task 10.1). */
export const MAX_TASK_STEPS = 20;

export const taskStepTitleSchema = z
  .string()
  .trim()
  .min(1, "Vui lòng nhập nội dung bước.")
  .max(200, "Mỗi bước tối đa 200 ký tự.");

/** A new checklist step for one of the user's tasks. */
export const addTaskStepSchema = z.object({
  taskId: taskIdSchema,
  title: taskStepTitleSchema,
});

/** Step ids are uuids, like task ids. */
export const taskStepIdSchema = taskIdSchema;
