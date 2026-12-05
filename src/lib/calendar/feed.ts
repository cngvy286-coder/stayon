import { createHash, randomBytes } from "node:crypto";

/**
 * Secret calendar-feed links (Task 12.2). Server-only (node:crypto).
 * A token is 32 random bytes in base64url: 43 characters, 256 bits, impossible to guess.
 * The database stores only its SHA-256 hex hash (calendar_feed() hashes the same way).
 */
export const FEED_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
export const FEED_PATH = "/api/calendar/feed";

export function generateFeedToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashFeedToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function isFeedToken(value: string): boolean {
  return FEED_TOKEN_PATTERN.test(value);
}

/** The link calendar apps subscribe to. ".ics" helps apps such as Outlook recognise it. */
export function feedUrl(origin: string, token: string): string {
  return `${origin.replace(/\/+$/, "")}${FEED_PATH}/${token}.ics`;
}

/** The token from the last path segment ("<token>.ics" or "<token>"), or null if malformed. */
export function tokenFromSegment(segment: string): string | null {
  const token = segment.endsWith(".ics") ? segment.slice(0, -".ics".length) : segment;
  return isFeedToken(token) ? token : null;
}
