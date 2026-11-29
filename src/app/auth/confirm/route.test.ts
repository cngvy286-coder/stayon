import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

const verifyOtp = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { verifyOtp } }),
}));

const BASE = "https://stayon-vert.vercel.app";

async function open(query: string) {
  const response = await GET(new NextRequest(`${BASE}/auth/confirm?${query}`));
  return response.headers.get("location");
}

beforeEach(() => {
  verifyOtp.mockReset();
});

describe("GET /auth/confirm", () => {
  it("confirms a sign-up and opens the dashboard", async () => {
    verifyOtp.mockResolvedValue({ error: null });
    expect(await open("token_hash=abc&type=email")).toBe(`${BASE}/dashboard`);
    expect(verifyOtp).toHaveBeenCalledWith({ type: "email", token_hash: "abc" });
  });

  it("opens the new-password form after a reset link", async () => {
    verifyOtp.mockResolvedValue({ error: null });
    expect(await open("token_hash=abc&type=recovery&next=/reset-password")).toBe(
      `${BASE}/reset-password`,
    );
  });

  it("explains an expired or used link", async () => {
    verifyOtp.mockResolvedValue({ error: { code: "otp_expired" } });
    expect(await open("token_hash=abc&type=recovery")).toBe(`${BASE}/login?error=link_expired`);
  });

  it("rejects a broken link without calling Supabase", async () => {
    expect(await open("type=email")).toBe(`${BASE}/login?error=link_invalid`);
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("treats other errors as an invalid link", async () => {
    verifyOtp.mockResolvedValue({ error: { code: "bad_jwt" } });
    expect(await open("token_hash=abc&type=email")).toBe(`${BASE}/login?error=link_invalid`);
  });
});
