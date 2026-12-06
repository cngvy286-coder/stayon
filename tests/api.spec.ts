import { expect, test } from "@playwright/test";

test.describe("API lịch", () => {
  test("downloading the calendar needs an account", async ({ request }) => {
    const response = await request.get("/api/calendar/export");
    expect(response.status()).toBe(401);
  });

  test("a malformed sync link is not found", async ({ request }) => {
    const response = await request.get("/api/calendar/feed/khong-hop-le.ics");
    expect(response.status()).toBe(404);
  });

  test("a well-formed but unknown sync link is not found", async ({ request }) => {
    // 43 base64url characters, like a real token, but no user has it.
    const response = await request.get(`/api/calendar/feed/${"A".repeat(43)}.ics`);
    expect(response.status()).toBe(404);
  });
});
