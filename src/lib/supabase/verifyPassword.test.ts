import { beforeEach, describe, expect, it, vi } from "vitest";

import { verifyPassword } from "./verifyPassword";

const { createClient, signInWithPassword, signOut } = vi.hoisted(() => {
  const signInWithPassword = vi.fn();
  const signOut = vi.fn();
  return {
    signInWithPassword,
    signOut,
    createClient: vi.fn(() => ({ auth: { signInWithPassword, signOut } })),
  };
});
vi.mock("@supabase/supabase-js", () => ({ createClient }));
vi.mock("./env", () => ({
  getSupabaseEnv: () => ({ url: "https://demo.supabase.co", publishableKey: "sb_publishable_x" }),
}));

beforeEach(() => {
  createClient.mockClear();
  signInWithPassword.mockReset();
  signOut.mockReset().mockResolvedValue({ error: null });
});

describe("verifyPassword", () => {
  it("uses a client that stores no session", async () => {
    signInWithPassword.mockResolvedValue({ error: null });
    await verifyPassword("vy@example.com", "matkhau1");
    expect(createClient).toHaveBeenCalledWith("https://demo.supabase.co", "sb_publishable_x", {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  });

  it("accepts the right password and ends only the extra session", async () => {
    signInWithPassword.mockResolvedValue({ error: null });
    expect(await verifyPassword("vy@example.com", "matkhau1")).toEqual({ ok: true });
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "vy@example.com",
      password: "matkhau1",
    });
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("returns the Supabase error code for a wrong password", async () => {
    signInWithPassword.mockResolvedValue({ error: { code: "invalid_credentials" } });
    expect(await verifyPassword("vy@example.com", "sai")).toEqual({
      ok: false,
      code: "invalid_credentials",
    });
    expect(signOut).not.toHaveBeenCalled();
  });
});
