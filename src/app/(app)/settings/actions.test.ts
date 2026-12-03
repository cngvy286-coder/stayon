import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  changePassword,
  type PasswordFormState,
  removePushSubscription,
  savePushSubscription,
} from "./actions";

const { getClaims, updateUser, verifyPassword, rpc, deleteEq, from } = vi.hoisted(() => ({
  getClaims: vi.fn(),
  updateUser: vi.fn(),
  verifyPassword: vi.fn(),
  rpc: vi.fn(),
  deleteEq: vi.fn(),
  from: vi.fn(),
}));

vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "user-agent": "Chrome on Windows" }),
}));
vi.mock("@/lib/data/events", () => ({
  requireUser: async () => ({
    supabase: { auth: { getClaims, updateUser }, rpc, from },
    userId: "u1",
  }),
}));
vi.mock("@/lib/supabase/verifyPassword", () => ({ verifyPassword }));

const idle: PasswordFormState = { status: "idle" };

function submit(values: Record<string, string>) {
  const formData = new FormData();
  Object.entries(values).forEach(([key, value]) => formData.set(key, value));
  return changePassword(idle, formData);
}

const valid = {
  currentPassword: "matkhaucu1",
  password: "matkhaumoi2",
  confirmPassword: "matkhaumoi2",
};

beforeEach(() => {
  getClaims.mockReset().mockResolvedValue({ data: { claims: { email: "vy@example.com" } } });
  updateUser.mockReset().mockResolvedValue({ error: null });
  verifyPassword.mockReset().mockResolvedValue({ ok: true });
  rpc.mockReset().mockResolvedValue({ error: null });
  deleteEq.mockReset().mockResolvedValue({ error: null });
  from.mockReset().mockReturnValue({ delete: () => ({ eq: deleteEq }) });
});

describe("changePassword", () => {
  it("checks the current password, then saves the new one", async () => {
    expect(await submit(valid)).toEqual({ status: "success" });
    expect(verifyPassword).toHaveBeenCalledWith("vy@example.com", "matkhaucu1");
    expect(updateUser).toHaveBeenCalledWith({ password: "matkhaumoi2" });
  });

  it("shows form errors without calling Supabase", async () => {
    const result = await submit({ ...valid, confirmPassword: "khac1234" });
    expect(result.fieldErrors).toEqual({ confirmPassword: "Mật khẩu nhập lại không khớp." });
    expect(verifyPassword).not.toHaveBeenCalled();
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("keeps the password when the current one is wrong", async () => {
    verifyPassword.mockResolvedValue({ ok: false, code: "invalid_credentials" });
    const result = await submit(valid);
    expect(result).toEqual({
      status: "error",
      fieldErrors: { currentPassword: "Mật khẩu hiện tại không đúng." },
    });
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("reports rate limits from the password check", async () => {
    verifyPassword.mockResolvedValue({ ok: false, code: "over_request_rate_limit" });
    const result = await submit(valid);
    expect(result.message).toBe("Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.");
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("translates Supabase errors when saving", async () => {
    updateUser.mockResolvedValue({ error: { code: "weak_password" } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await submit(valid);
    expect(result).toEqual({
      status: "error",
      message: "Mật khẩu quá yếu. Hãy dùng mật khẩu dài hơn, có cả chữ và số.",
    });
  });

  it("never sends passwords back to the form", async () => {
    verifyPassword.mockResolvedValue({ ok: false, code: "invalid_credentials" });
    expect(JSON.stringify(await submit(valid))).not.toContain("matkhau");
  });
});

const device = {
  endpoint: "https://fcm.googleapis.com/fcm/send/abc",
  keys: { p256dh: "BNcRdreALRFXTkOOUHK1", auth: "tBHItJI5svbpez7KI4CCXg" },
};

describe("savePushSubscription", () => {
  it("saves this device through the database function", async () => {
    expect(await savePushSubscription(device)).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith("save_push_subscription", {
      p_endpoint: device.endpoint,
      p_p256dh: device.keys.p256dh,
      p_auth: device.keys.auth,
      p_user_agent: "Chrome on Windows",
    });
  });

  it("rejects data that isn't a push subscription", async () => {
    const result = await savePushSubscription({ endpoint: "http://evil.example", keys: {} });
    expect(result.ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("reports database errors in Vietnamese", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    rpc.mockResolvedValue({ error: { code: "42501" } });
    expect(await savePushSubscription(device)).toEqual({
      ok: false,
      message: "Không lưu được thiết bị này. Vui lòng thử lại.",
    });
  });
});

describe("removePushSubscription", () => {
  it("deletes the device by its endpoint (RLS keeps it to the user's own)", async () => {
    expect(await removePushSubscription(device.endpoint)).toEqual({ ok: true });
    expect(from).toHaveBeenCalledWith("push_subscriptions");
    expect(deleteEq).toHaveBeenCalledWith("endpoint", device.endpoint);
  });

  it("ignores anything that isn't an endpoint", async () => {
    expect((await removePushSubscription(42)).ok).toBe(false);
    expect(from).not.toHaveBeenCalled();
  });
});
