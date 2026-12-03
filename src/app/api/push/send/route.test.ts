import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

const { sendDueReminders, sendNotification, createAdminClient } = vi.hoisted(() => ({
  sendDueReminders: vi.fn(),
  sendNotification: vi.fn(),
  createAdminClient: vi.fn(() => ({ admin: true })),
}));
vi.mock("@/lib/push/sendDueReminders", () => ({ sendDueReminders }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient }));
vi.mock("web-push", () => ({ default: { sendNotification } }));

const ENV = {
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: "pub",
  VAPID_PRIVATE_KEY: "priv",
  SUPABASE_SECRET_KEY: "sb_secret_x",
  CRON_SECRET: "dung-roi",
};

function call(authorization?: string) {
  return POST(
    new Request("https://stayon-vert.vercel.app/api/push/send", {
      method: "POST",
      headers: authorization ? { authorization } : {},
    }),
  );
}

beforeEach(() => {
  for (const [key, value] of Object.entries(ENV)) vi.stubEnv(key, value);
  sendDueReminders.mockReset().mockResolvedValue({ due: 1, sent: 1, failed: 0, removed: 0 });
  sendNotification.mockReset();
  createAdminClient.mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/push/send", () => {
  it("refuses calls without the cron secret", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("Bearer sai-roi")).status).toBe(401);
    expect(sendDueReminders).not.toHaveBeenCalled();
  });

  it("says when push isn't configured", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("VAPID_PRIVATE_KEY", "");
    const response = await call("Bearer dung-roi");
    expect(response.status).toBe(503);
    expect(sendDueReminders).not.toHaveBeenCalled();
  });

  it("sends the due reminders with the secret-key client", async () => {
    const response = await call("Bearer dung-roi");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ due: 1, sent: 1, failed: 0, removed: 0 });
    expect(createAdminClient).toHaveBeenCalledWith("sb_secret_x");
    expect(sendDueReminders).toHaveBeenCalledWith(
      { admin: true },
      expect.any(Function),
      expect.any(Date),
    );
  });

  it("signs pushes with the VAPID keys and a short lifetime", async () => {
    await call("Bearer dung-roi");
    const send = sendDueReminders.mock.calls[0][1] as (t: unknown, p: string) => Promise<unknown>;
    const target = { endpoint: "https://push.example/a", keys: { p256dh: "k", auth: "a" } };
    await send(target, "{}");
    expect(sendNotification).toHaveBeenCalledWith(target, "{}", {
      TTL: 600,
      urgency: "high",
      vapidDetails: {
        subject: "https://stayon-vert.vercel.app",
        publicKey: "pub",
        privateKey: "priv",
      },
    });
  });

  it("answers 500 when sending fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    sendDueReminders.mockRejectedValue(new Error("db down"));
    expect((await call("Bearer dung-roi")).status).toBe(500);
  });
});
