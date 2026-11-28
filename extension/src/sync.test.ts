import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getState, setState } from "./storage";
import type { SyncedRule } from "./rules";
import { applyBlocking, getStatus, signIn, signOut, syncRules } from "./sync";

/** In-memory stand-in for the parts of the chrome.* API the extension uses. */
function fakeChrome() {
  let storage: Record<string, unknown> = {};
  let dynamicRules: chrome.declarativeNetRequest.Rule[] = [];
  const tabs: { id: number; url: string }[] = [];

  const api = {
    storage: {
      local: {
        get: vi.fn(async (key: string) => (key in storage ? { [key]: storage[key] } : {})),
        set: vi.fn(async (items: Record<string, unknown>) => {
          storage = { ...storage, ...structuredClone(items) };
        }),
        remove: vi.fn(async (key: string) => {
          delete storage[key];
        }),
      },
    },
    declarativeNetRequest: {
      getDynamicRules: vi.fn(async () => dynamicRules),
      updateDynamicRules: vi.fn(
        async ({
          removeRuleIds = [],
          addRules = [],
        }: chrome.declarativeNetRequest.UpdateRuleOptions) => {
          dynamicRules = [
            ...dynamicRules.filter((r) => !removeRuleIds.includes(r.id)),
            ...addRules,
          ];
        },
      ),
    },
    tabs: {
      query: vi.fn(async () => tabs),
      update: vi.fn(async (id: number, { url }: { url: string }) => {
        const tab = tabs.find((t) => t.id === id);
        if (tab) tab.url = url;
      }),
    },
    runtime: { getURL: (p: string) => `chrome-extension://stayon${p}` },
  };

  return { api, tabs, rules: () => dynamicRules };
}

const VN_MONDAY_9AM = new Date("2026-11-23T09:00:00+07:00");
const youtube: SyncedRule = {
  domain: "youtube.com",
  days_of_week: [1, 2, 3, 4, 5],
  start_time: "08:00:00",
  end_time: "11:30:00",
  enabled: true,
};
const session = {
  accessToken: "a",
  refreshToken: "r",
  expiresAt: Date.now() + 3_600_000,
  userId: "u1",
  email: "ban@example.com",
};

/** Serve Supabase responses by URL. */
function serve(routes: Record<string, { status: number; body: unknown }>) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const match = Object.entries(routes).find(([part]) => url.includes(part));
      const { status, body } = match ? match[1] : { status: 404, body: {} };
      return new Response(JSON.stringify(body), { status });
    }),
  );
}

let chromeMock: ReturnType<typeof fakeChrome>;

beforeEach(() => {
  chromeMock = fakeChrome();
  vi.stubGlobal("chrome", chromeMock.api);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("applyBlocking", () => {
  it("adds a redirect rule while a rule is active and removes it afterwards", async () => {
    await setState({ session, rules: [youtube], timeZone: "Asia/Ho_Chi_Minh" });

    await applyBlocking(VN_MONDAY_9AM);
    expect(chromeMock.rules()).toHaveLength(1);
    expect(chromeMock.rules()[0].condition.requestDomains).toEqual(["youtube.com"]);
    expect((await getState()).activeBlocks).toEqual([{ domain: "youtube.com", until: "11:30" }]);

    await applyBlocking(new Date("2026-11-23T12:00:00+07:00"));
    expect(chromeMock.rules()).toEqual([]);
  });

  it("sends tabs already on a blocked site (or a subdomain) to the blocked page", async () => {
    chromeMock.tabs.push(
      { id: 1, url: "https://m.youtube.com/watch?v=1" },
      { id: 2, url: "https://example.com/" },
    );
    await setState({ session, rules: [youtube] });

    await applyBlocking(VN_MONDAY_9AM);

    expect(chromeMock.tabs[0].url).toBe(
      "chrome-extension://stayon/blocked.html?domain=youtube.com&until=11%3A30",
    );
    expect(chromeMock.tabs[1].url).toBe("https://example.com/");
  });

  it("blocks nothing when signed out, even with cached rules", async () => {
    await setState({ session: null, rules: [youtube] });
    await applyBlocking(VN_MONDAY_9AM);
    expect(chromeMock.rules()).toEqual([]);
  });

  it("does not rewrite the rules when nothing changed", async () => {
    await setState({ session, rules: [youtube] });
    await applyBlocking(VN_MONDAY_9AM);
    await applyBlocking(VN_MONDAY_9AM);
    expect(chromeMock.api.declarativeNetRequest.updateDynamicRules).toHaveBeenCalledTimes(1);
  });
});

describe("sign in, sync and sign out", () => {
  it("signs in, downloads rules and timezone, and reports the status", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(VN_MONDAY_9AM);
    serve({
      "grant_type=password": {
        status: 200,
        body: {
          access_token: "a",
          refresh_token: "r",
          expires_in: 3600,
          user: { id: "u1", email: "ban@example.com" },
        },
      },
      "/rest/v1/block_rules": { status: 200, body: [youtube] },
      "/rest/v1/profiles": { status: 200, body: [{ timezone: "Asia/Ho_Chi_Minh" }] },
    });

    await signIn("ban@example.com", "matkhau123");

    expect(await getStatus()).toMatchObject({
      signedIn: true,
      email: "ban@example.com",
      rulesCount: 1,
      activeBlocks: [{ domain: "youtube.com", until: "11:30" }],
      lastError: null,
    });
    expect(chromeMock.rules()).toHaveLength(1);
  });

  it("keeps blocking with cached rules when offline", async () => {
    await setState({ session, rules: [youtube] });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );

    await syncRules();

    const state = await getState();
    expect(state.rules).toEqual([youtube]);
    expect(state.lastError).toMatch(/Không kết nối được/);
  });

  it("signs out when the server rejects the session", async () => {
    await setState({ session, rules: [youtube] });
    serve({ "/rest/v1/": { status: 401, body: {} } });

    await syncRules();

    expect((await getStatus()).signedIn).toBe(false);
    expect(chromeMock.rules()).toEqual([]);
  });

  it("refreshes an expiring session before syncing", async () => {
    await setState({ session: { ...session, expiresAt: Date.now() + 10_000 }, rules: [] });
    serve({
      "grant_type=refresh_token": {
        status: 200,
        body: {
          access_token: "a2",
          refresh_token: "r2",
          expires_in: 3600,
          user: { id: "u1", email: "ban@example.com" },
        },
      },
      "/rest/v1/block_rules": { status: 200, body: [] },
      "/rest/v1/profiles": { status: 200, body: [] },
    });

    await syncRules();

    expect((await getState()).session?.accessToken).toBe("a2");
  });

  it("clears everything and removes the block rules on sign out", async () => {
    await setState({ session, rules: [youtube] });
    await applyBlocking(VN_MONDAY_9AM);
    serve({ "/auth/v1/logout": { status: 200, body: {} } });

    await signOut();

    expect(await getStatus()).toMatchObject({ signedIn: false, rulesCount: 0 });
    expect(chromeMock.rules()).toEqual([]);
  });
});
