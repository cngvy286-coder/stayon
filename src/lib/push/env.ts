/** Server-only settings for sending pushes. Never import this from a client component. */
export type PushServerEnv = {
  vapidPublicKey: string;
  vapidPrivateKey: string;
  /** Contact for push services: a mailto: or https: URL. */
  vapidSubject: string;
  /** Supabase secret key (sb_secret_...): reads every user's reminders. Server only. */
  supabaseSecretKey: string;
  /** Shared with the Supabase cron job (Vault) to call /api/push/send. */
  cronSecret: string;
};

const NAMES = {
  vapidPublicKey: "NEXT_PUBLIC_VAPID_PUBLIC_KEY",
  vapidPrivateKey: "VAPID_PRIVATE_KEY",
  supabaseSecretKey: "SUPABASE_SECRET_KEY",
  cronSecret: "CRON_SECRET",
} as const;

/**
 * Read and check the push env vars. Returns the names that are missing instead of
 * throwing, so the route can answer with a clear message.
 */
export function readPushEnv(
  env: Record<string, string | undefined>,
  fallbackSubject: string,
): { ok: true; value: PushServerEnv } | { ok: false; missing: string[] } {
  const missing = Object.values(NAMES).filter((name) => !env[name]?.trim());
  if (missing.length > 0) return { ok: false, missing };

  const subject = env.VAPID_SUBJECT?.trim();
  return {
    ok: true,
    value: {
      vapidPublicKey: env[NAMES.vapidPublicKey]!.trim(),
      vapidPrivateKey: env[NAMES.vapidPrivateKey]!.trim(),
      vapidSubject: subject && /^(mailto:|https:\/\/)/.test(subject) ? subject : fallbackSubject,
      supabaseSecretKey: env[NAMES.supabaseSecretKey]!.trim(),
      cronSecret: env[NAMES.cronSecret]!.trim(),
    },
  };
}
