import { z } from "zod";

import { isDateKey } from "@/lib/utils/date";
import { CUSTOM_REMINDER_REPEATS } from "@/types/reminder";

/**
 * Fields of the "Thêm nhắc nhở" / "Sửa nhắc nhở" form (Task 16.1). Date and time are in the
 * user's own timezone; repeat is "" (once) or one of CUSTOM_REMINDER_REPEATS.
 */
export const reminderFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập nội dung nhắc.")
    .max(100, "Nội dung nhắc tối đa 100 ký tự."),
  date: z.string().refine(isDateKey, "Ngày không hợp lệ."),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Giờ không hợp lệ."),
  repeat: z
    .union([z.literal(""), z.enum(CUSTOM_REMINDER_REPEATS)], "Kiểu lặp không hợp lệ.")
    .transform((value) => (value === "" ? null : value)),
  note: z
    .string()
    .trim()
    .max(1000, "Ghi chú tối đa 1000 ký tự.")
    .transform((value) => (value === "" ? null : value)),
});

export type ReminderFormInput = z.infer<typeof reminderFormSchema>;

/** Reminder ids are UUIDs; checked before they reach a database query. */
export const reminderIdSchema = z.uuid();
