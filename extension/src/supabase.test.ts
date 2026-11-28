import { afterEach, describe, expect, it, vi } from "vitest";

import {
  AuthError,
  NetworkError,
  fetchEnabledRules,
  fetchTimezone,
  refreshSession,
  signInWithPassword,
  type Session,
} from "./supabase";

const tokenBody = {
  access_token: "access-1",
  refresh_token: "refresh-1",
  expires_in: 3600,
  user: { id: "user-1", email: "ban@example.com" },
};

function respond(status: number, body: unknown) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status }));
}

const session: Session = {
  accessToken: "access-1",
  refreshToken: "refresh-1",
  expiresAt: Date.now() + 3_600_000,
  userId: "user-1",
  email: "ban@example.com",
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("signInWithPassword", () => {
  it("returns a session for the right password", async () => {
    const fetchMock = respond(200, tokenBody);
    vi.stubGlobal("fetch", fetchMock);

    const result = await signInWithPassword("  ban@example.com ", "matkhau123");

    expect(result).toMatchObject({
      accessToken: "access-1",
      refreshToken: "refresh-1",
      userId: "user-1",
      email: "ban@example.com",
    });
    expect(result.expiresAt).toBeGreaterThan(Date.now());
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/auth/v1/token?grant_type=password");
    expect(JSON.parse(String(init.body))).toEqual({
      email: "ban@example.com",
      password: "matkhau123",
    });
  });

  it("explains a wrong password in Vietnamese", async () => {
    vi.stubGlobal("fetch", respond(400, { error_code: "invalid_credentials" }));
    await expect(signInWithPassword("a@b.com", "sai")).rejects.toThrow(
      new AuthError("Email hoặc mật khẩu không đúng."),
    );
  });

  it("reports being offline as a network error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    await expect(signInWithPassword("a@b.com", "x")).rejects.toBeInstanceOf(NetworkError);
  });
});

describe("refreshSession", () => {
  it("swaps the refresh token for a new session", async () => {
    const fetchMock = respond(200, { ...tokenBody, access_token: "access-2" });
    vi.stubGlobal("fetch", fetchMock);

    expect((await refreshSession("refresh-1")).accessToken).toBe("access-2");
    const [url] = fetchMock.mock.calls[0] as unknown as [string];
    expect(url).toContain("grant_type=refresh_token");
  });

  it("treats a revoked refresh token as signed out", async () => {
    vi.stubGlobal("fetch", respond(400, { error_code: "refresh_token_not_found" }));
    await expect(refreshSession("old")).rejects.toBeInstanceOf(AuthError);
  });
});

describe("reading data with the user's token", () => {
  it("fetches enabled rules with the access token", async () => {
    const rules = [
      {
        domain: "facebook.com",
        days_of_week: [1],
        start_time: "08:00:00",
        end_time: "09:00:00",
        enabled: true,
      },
    ];
    const fetchMock = respond(200, rules);
    vi.stubGlobal("fetch", fetchMock);

    expect(await fetchEnabledRules(session)).toEqual(rules);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/rest/v1/block_rules");
    expect(url).toContain("enabled=eq.true");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer access-1");
  });

  it("reads the timezone from the profile", async () => {
    vi.stubGlobal("fetch", respond(200, [{ timezone: "Asia/Ho_Chi_Minh" }]));
    expect(await fetchTimezone(session)).toBe("Asia/Ho_Chi_Minh");
  });

  it("turns 401 into an auth error and 5xx into a network error", async () => {
    vi.stubGlobal("fetch", respond(401, {}));
    await expect(fetchEnabledRules(session)).rejects.toBeInstanceOf(AuthError);

    vi.stubGlobal("fetch", respond(503, {}));
    await expect(fetchEnabledRules(session)).rejects.toBeInstanceOf(NetworkError);
  });
});
