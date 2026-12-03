import { describe, expect, it } from "vitest";

import { readPushEnv } from "./env";

const full = {
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: "pub",
  VAPID_PRIVATE_KEY: "priv",
  SUPABASE_SECRET_KEY: "sb_secret_x",
  CRON_SECRET: "cron",
};

describe("readPushEnv", () => {
  it("lists the missing variables", () => {
    expect(readPushEnv({ VAPID_PRIVATE_KEY: "priv", CRON_SECRET: " " }, "https://a.b")).toEqual({
      ok: false,
      missing: ["NEXT_PUBLIC_VAPID_PUBLIC_KEY", "SUPABASE_SECRET_KEY", "CRON_SECRET"],
    });
  });

  it("uses VAPID_SUBJECT when it is a mailto: or https: URL", () => {
    const result = readPushEnv({ ...full, VAPID_SUBJECT: "mailto:ban@example.com" }, "https://a.b");
    expect(result.ok && result.value.vapidSubject).toBe("mailto:ban@example.com");
  });

  it("falls back to the site URL otherwise", () => {
    expect(readPushEnv(full, "https://a.b")).toEqual({
      ok: true,
      value: {
        vapidPublicKey: "pub",
        vapidPrivateKey: "priv",
        vapidSubject: "https://a.b",
        supabaseSecretKey: "sb_secret_x",
        cronSecret: "cron",
      },
    });
    const odd = readPushEnv({ ...full, VAPID_SUBJECT: "ban@example.com" }, "https://a.b");
    expect(odd.ok && odd.value.vapidSubject).toBe("https://a.b");
  });
});
