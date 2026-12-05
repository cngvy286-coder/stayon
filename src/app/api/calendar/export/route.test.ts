import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

const { getClaims, getEventsForExport, getUserTimezone, getOpenTasksWithDeadline } = vi.hoisted(
  () => ({
    getClaims: vi.fn(),
    getEventsForExport: vi.fn(),
    getUserTimezone: vi.fn(),
    getOpenTasksWithDeadline: vi.fn(),
  }),
);
vi.mock("next/server", () => ({ connection: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getClaims } }),
}));
vi.mock("@/lib/data/events", () => ({ getEventsForExport, getUserTimezone }));
vi.mock("@/lib/data/tasks", () => ({ getOpenTasksWithDeadline }));

beforeEach(() => {
  vi.clearAllMocks();
  getUserTimezone.mockResolvedValue("Asia/Ho_Chi_Minh");
  getEventsForExport.mockResolvedValue([
    {
      id: "e1",
      title: "Toán",
      note: null,
      start_at: "2026-12-07T00:30:00.000Z",
      end_at: "2026-12-07T02:00:00.000Z",
      color: "brand",
      repeat_days: null,
      repeat_until: null,
      remind_before_minutes: null,
    },
  ]);
  getOpenTasksWithDeadline.mockResolvedValue([]);
});

describe("GET /api/calendar/export", () => {
  it("refuses signed-out visitors without reading any data", async () => {
    getClaims.mockResolvedValue({ data: null });
    const response = await GET();
    expect(response.status).toBe(401);
    expect(getEventsForExport).not.toHaveBeenCalled();
    expect(getOpenTasksWithDeadline).not.toHaveBeenCalled();
  });

  it("sends the user's calendar as a stayon.ics download", async () => {
    getClaims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
    const response = await GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/calendar; charset=utf-8");
    expect(response.headers.get("content-disposition")).toBe('attachment; filename="stayon.ics"');
    expect(response.headers.get("cache-control")).toContain("no-store");
    const body = await response.text();
    expect(body).toContain("UID:event-e1@stayon");
    expect(body).toContain("SUMMARY:Toán");

    // One-off events from 30 days ago, series not finished before today (Vietnam date).
    const [since, todayKey] = getEventsForExport.mock.calls[0] as [Date, string];
    expect(Date.now() - since.getTime()).toBeGreaterThanOrEqual(30 * 24 * 60 * 60 * 1000 - 1000);
    expect(todayKey).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
