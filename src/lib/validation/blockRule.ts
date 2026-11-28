import { z } from "zod";

import { normalizeDomain, timeToMinutes } from "@/lib/focus/rules";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Giờ không hợp lệ.");

/**
 * Fields of the "Thêm luật chặn" form:
 * - domain: anything the user typed or pasted (a URL is fine), stored normalised
 * - days: ISO weekdays joined by commas, e.g. "1,2,3,4,5"; stored sorted and de-duplicated
 * - startTime / endTime: "HH:mm"; end before start means the window crosses midnight
 */
export const blockRuleFormSchema = z
  .object({
    domain: z
      .string()
      .transform((value) => normalizeDomain(value))
      .refine((value) => value !== null, "Tên miền không hợp lệ. Ví dụ: facebook.com")
      .transform((value) => value as string),
    days: z
      .string()
      .optional()
      .transform((value) =>
        [...new Set((value ?? "").split(",").filter(Boolean).map(Number))].sort((a, b) => a - b),
      )
      .refine((days) => days.length > 0, "Chọn ít nhất một thứ.")
      .refine((days) => days.every((day) => Number.isInteger(day) && day >= 1 && day <= 7), {
        message: "Thứ không hợp lệ.",
      }),
    startTime: time,
    endTime: time,
  })
  .superRefine((data, ctx) => {
    if (
      time.safeParse(data.startTime).success &&
      time.safeParse(data.endTime).success &&
      timeToMinutes(data.startTime) === timeToMinutes(data.endTime)
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Giờ kết thúc phải khác giờ bắt đầu.",
        path: ["endTime"],
      });
    }
  });

export type BlockRuleFormInput = z.infer<typeof blockRuleFormSchema>;

export const blockRuleIdSchema = z.uuid();
