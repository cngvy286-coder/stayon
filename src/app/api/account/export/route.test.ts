import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

const { getClaims, getUserTimezone, buildAccountExport } = vi.hoisted(() => ({
  getClaims: vi.fn(),
  getUserTimezone: vi.fn(),
  buildAccountExport: vi.fn(),
}));
vi.mock("next/server", () => ({ connection: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getClaims } }),
}));
vi.mock("@/lib/data/events", () => ({ getUserTimezone }));
vi.mock("@/lib/data/accountExport", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data/accountExport")>()),
  buildAccountExport,
}));

beforeEach(() => {
  vi.clearAllMocks();
  getUserTimezone.mockResolvedValue("Asia/Ho_Chi_Minh");
  buildAccountExport.mockResolvedValue({ app: "STAYON", events: [{ id: "e1" }] });
});

describe("GET /api/account/export", () => {
  it("refuses signed-out visitors without reading any data", async () => {
    getClaims.mockResolvedValue({ data: null });
    const response = await GET(new Request("http://localhost/api/account/export"));

    expect(response.status).toBe(401);
    expect(buildAccountExport).not.toHaveBeenCalled();
  });

  it("sends the user's data as a dated JSON download that is never cached", async () => {
    getClaims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
    const response = await GET(new Request("http://localhost/api/account/export"));

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8");
    expect(response.headers.get("content-disposition")).toMatch(
      /^attachment; filename="stayon-du-lieu-\d{4}-\d{2}-\d{2}\.json"$/,
    );
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toEqual({ app: "STAYON", events: [{ id: "e1" }] });
    expect(buildAccountExport).toHaveBeenCalledWith(expect.anything(), "user-1", expect.any(Date));
  });

  it("sends an Excel workbook with ?format=xlsx", async () => {
    getClaims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
    buildAccountExport.mockResolvedValue({
      app: "STAYON",
      exportedAt: "2026-12-08T13:00:00.000Z",
      note: "",
      profile: null,
      summary: {},
      unavailable: [],
      events: [],
      tasks: [],
      taskSteps: [],
      blockRules: [],
      focusSessions: [],
      customReminders: [],
      notificationDevices: [],
    });
    const response = await GET(new Request("http://localhost/api/account/export?format=xlsx"));

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(response.headers.get("content-disposition")).toMatch(
      /filename="stayon-du-lieu-.+\.xlsx"$/,
    );
    expect(response.headers.get("cache-control")).toContain("no-store");
    const bytes = new Uint8Array(await response.arrayBuffer());
    // A ZIP file starts with "PK\x03\x04".
    expect([...bytes.subarray(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
  });
});
