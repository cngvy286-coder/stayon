import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("next/server", () => ({ connection: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc }) }));

const TOKEN = "A".repeat(20) + "b_-" + "9".repeat(20);

function call(segment: string) {
  return GET(new Request(`https://stayon-vert.vercel.app/api/calendar/feed/${segment}`), {
    params: Promise.resolve({ token: segment }),
  });
}

beforeEach(() => {
  rpc.mockReset();
});

describe("GET /api/calendar/feed/[token]", () => {
  it("answers 404 for a malformed token without asking the database", async () => {
    for (const segment of ["abc", "abc.ics", `${TOKEN}x.ics`, "..%2F..%2Fetc"]) {
      expect((await call(segment)).status).toBe(404);
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it("answers 404 when no link matches (unknown or turned off)", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    const response = await call(`${TOKEN}.ics`);
    expect(response.status).toBe(404);
    expect(rpc).toHaveBeenCalledWith("calendar_feed", { p_token: TOKEN });
  });

  it("serves the owner's calendar as text/calendar", async () => {
    rpc.mockResolvedValue({
      data: {
        time_zone: "Asia/Ho_Chi_Minh",
        events: [
          {
            id: "e1",
            title: "Toán",
            note: null,
            start_at: "2026-12-07T00:30:00+00:00",
            end_at: "2026-12-07T02:00:00+00:00",
            color: "brand",
            repeat_days: null,
            repeat_until: null,
            remind_before_minutes: null,
          },
        ],
        tasks: [
          {
            id: "t1",
            title: "Nộp bài",
            note: null,
            due_at: "2026-12-08T10:00:00+00:00",
            remind_before_minutes: null,
          },
        ],
      },
      error: null,
    });
    const response = await call(`${TOKEN}.ics`);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/calendar; charset=utf-8");
    expect(response.headers.get("x-robots-tag")).toContain("noindex");
    const body = await response.text();
    expect(body).toContain("UID:event-e1@stayon");
    expect(body).toContain("DTSTART:20261207T003000Z");
    expect(body).toContain("SUMMARY:📌 Nộp bài");
  });

  it("answers 503 when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    rpc.mockResolvedValue({ data: null, error: { code: "x", message: "down" } });
    expect((await call(TOKEN)).status).toBe(503);
  });
});
