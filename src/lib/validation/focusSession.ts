import { z } from "zod";

import { MAX_MINUTES, MIN_MINUTES } from "@/lib/focus/pomodoro";

import { taskIdSchema } from "./task";

/** A finished Pomodoro focus phase to record (Task 9.2). Same limits as the timer settings. */
export const focusSessionSchema = z.object({
  taskId: taskIdSchema,
  minutes: z.number().int().min(MIN_MINUTES).max(MAX_MINUTES),
});
