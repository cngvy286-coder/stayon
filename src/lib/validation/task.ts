import { z } from "zod";

import { remindBeforeField } from "@/lib/reminders";
import { isDateKey } from "@/lib/utils/date";
import { TASK_PRIORITIES, TASK_REPEATS, TASK_STATUSES, type TaskRepeat } from "@/types/task";

/** Time used when a deadline has a date but no time: end of that day. */
export const DEFAULT_DUE_TIME = "23:59";

/**
 * Fields of the "Thêm việc" form. The deadline is optional and given in the user's timezone:
 * dueDate "YYYY-MM-DD" or "", dueTime "HH:mm" or "".
 */
export const taskFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Vui lòng nhập tên việc.")
      .max(200, "Tên việc tối đa 200 ký tự."),
    note: z
      .string()
      .trim()
      .max(1000, "Ghi chú tối đa 1000 ký tự.")
      .transform((value) => (value === "" ? null : value)),
    dueDate: z
      .string()
      .optional()
      .transform((value) => value ?? "")
      .refine((value) => value === "" || isDateKey(value), "Ngày không hợp lệ."),
    dueTime: z
      .string()
      .optional()
      .transform((value) => value ?? "")
      .refine(
        (value) => value === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(value),
        "Giờ không hợp lệ.",
      ),
    priority: z.enum(TASK_PRIORITIES, "Vui lòng chọn độ ưu tiên."),
    remindBefore: remindBeforeField,
    /** "" = does not repeat (Task 10.2). */
    repeat: z
      .string()
      .optional()
      .transform((value) => value ?? "")
      .refine(
        (value) => value === "" || (TASK_REPEATS as readonly string[]).includes(value),
        "Kiểu lặp lại không hợp lệ.",
      )
      .transform((value) => (value === "" ? null : (value as TaskRepeat))),
  })
  .superRefine((data, ctx) => {
    if (data.dueTime !== "" && data.dueDate === "") {
      ctx.addIssue({
        code: "custom",
        message: "Chọn ngày cho hạn chót (hoặc xóa giờ).",
        path: ["dueDate"],
      });
    }
    // The next occurrence is counted from the deadline, so it needs one.
    if (data.repeat !== null && data.dueDate === "") {
      ctx.addIssue({
        code: "custom",
        message: "Việc lặp lại cần có hạn chót.",
        path: ["repeat"],
      });
    }
    // A reminder counts back from the deadline, so it needs one.
    if (data.remindBefore !== null && data.dueDate === "") {
      ctx.addIssue({
        code: "custom",
        message: "Cần có hạn chót để nhắc. Chọn ngày hạn hoặc tắt nhắc.",
        path: ["remindBefore"],
      });
    }
  })
  .transform(({ dueDate, dueTime, ...rest }) => ({
    ...rest,
    /** null = no deadline. */
    due: dueDate === "" ? null : { date: dueDate, time: dueTime || DEFAULT_DUE_TIME },
  }));

export type TaskFormInput = z.infer<typeof taskFormSchema>;

/** Task ids are UUIDs; checked before they reach a database query. */
export const taskIdSchema = z.uuid();

export const taskStatusSchema = z.enum(TASK_STATUSES);
