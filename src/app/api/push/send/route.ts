import { timingSafeEqual } from "node:crypto";

import webpush from "web-push";

import { readPushEnv } from "@/lib/push/env";
import { type SendPush, sendDueReminders } from "@/lib/push/sendDueReminders";
import { createAdminClient } from "@/lib/supabase/admin";

/** Used when VAPID_SUBJECT is not set and the request isn't on https (localhost). */
const PUBLIC_SITE = "https://stayon-vert.vercel.app";
/** A reminder older than this is useless: push services drop it instead of delivering late. */
const PUSH_TTL_SECONDS = 10 * 60;

function sameSecret(given: string, expected: string) {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * POST /api/push/send — called every minute by the Supabase cron job (Task 4.3).
 * Sends the reminders that are due to every device with push turned on.
 * Protected by `Authorization: Bearer <CRON_SECRET>`.
 */
export async function POST(request: Request) {
  const origin = new URL(request.url).origin;
  const env = readPushEnv(process.env, origin.startsWith("https://") ? origin : PUBLIC_SITE);
  if (!env.ok) {
    console.error("push send: missing env vars", env.missing.join(", "));
    return Response.json({ error: "Push is not configured" }, { status: 503 });
  }

  const auth = request.headers.get("authorization") ?? "";
  if (!sameSecret(auth, `Bearer ${env.value.cronSecret}`)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { vapidSubject, vapidPublicKey, vapidPrivateKey } = env.value;
  const send: SendPush = (target, payload) =>
    webpush.sendNotification(target, payload, {
      TTL: PUSH_TTL_SECONDS,
      urgency: "high",
      vapidDetails: {
        subject: vapidSubject,
        publicKey: vapidPublicKey,
        privateKey: vapidPrivateKey,
      },
    });

  try {
    const summary = await sendDueReminders(
      createAdminClient(env.value.supabaseSecretKey),
      send,
      new Date(),
    );
    return Response.json(summary, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("push send failed:", error instanceof Error ? error.message : error);
    return Response.json({ error: "Send failed" }, { status: 500 });
  }
}
