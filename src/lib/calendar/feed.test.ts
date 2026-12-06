import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { feedUrl, generateFeedToken, hashFeedToken, isFeedToken, tokenFromSegment } from "./feed";

describe("calendar feed tokens", () => {
  it("are 43 base64url characters and different every time", () => {
    const tokens = new Set(Array.from({ length: 50 }, generateFeedToken));
    expect(tokens.size).toBe(50);
    for (const token of tokens) expect(isFeedToken(token)).toBe(true);
  });

  it("hash to lower-case SHA-256 hex, like the SQL function", () => {
    const token = "a".repeat(43);
    expect(hashFeedToken(token)).toBe(createHash("sha256").update(token).digest("hex"));
    expect(hashFeedToken(token)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("build the link and read the token back from it", () => {
    const token = generateFeedToken();
    const url = feedUrl("https://stayon-vert.vercel.app/", token);
    expect(url).toBe(`https://stayon-vert.vercel.app/api/calendar/feed/${token}.ics`);
    expect(tokenFromSegment(`${token}.ics`)).toBe(token);
    expect(tokenFromSegment(token)).toBe(token);
  });

  it("reject anything that is not a token", () => {
    expect(tokenFromSegment("abc.ics")).toBeNull();
    expect(tokenFromSegment(`${"a".repeat(42)}!`)).toBeNull();
    expect(tokenFromSegment(`${"a".repeat(44)}`)).toBeNull();
    expect(tokenFromSegment("../../etc/passwd")).toBeNull();
  });
});
