import { z } from "zod";

const base64url = /^[A-Za-z0-9_-]+=*$/;

/** A push endpoint from PushSubscription: always https, never huge. */
export const pushEndpointSchema = z
  .string()
  .max(2048)
  .refine((value) => {
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }, "Invalid push endpoint");

/** PushSubscription.toJSON() as the browser gives it (Task 4.3). */
export const pushSubscriptionSchema = z.object({
  endpoint: pushEndpointSchema,
  keys: z.object({
    p256dh: z.string().min(1).max(200).regex(base64url),
    auth: z.string().min(1).max(100).regex(base64url),
  }),
});

export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;
