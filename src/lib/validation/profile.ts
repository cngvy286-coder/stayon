import { z } from "zod";

import { isValidTimeZone } from "@/lib/utils/date";

import { displayNameSchema } from "./auth";

/** "Thông tin cá nhân" in Cài đặt. */
export const profileSchema = z.object({
  displayName: displayNameSchema,
  timezone: z
    .string()
    .trim()
    .min(1, "Vui lòng chọn múi giờ.")
    .refine(isValidTimeZone, "Múi giờ không hợp lệ."),
});

export type ProfileInput = z.infer<typeof profileSchema>;
