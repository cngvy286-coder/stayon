import { beforeEach, describe, expect, it, vi } from "vitest";

import { changePassword, type PasswordFormState } from "./actions";

const { getClaims, updateUser, verifyPassword } = vi.hoisted(() => ({
  getClaims: vi.fn(),
  updateUser: vi.fn(),
  verifyPassword: vi.fn(),
}));

vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/data/events", () => ({
  requireUser: async () => ({ supabase: { auth: { getClaims, updateUser } }, userId: "u1" }),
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
