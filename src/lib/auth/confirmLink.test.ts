import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { parseConfirmLink } from "./confirmLink";

const parse = (query: string) => parseConfirmLink(new URLSearchParams(query));

describe("parseConfirmLink", () => {
  it("reads a sign-up confirmation link", () => {
    expect(parse("token_hash=abc&type=email")).toEqual({
      tokenHash: "abc",
      type: "email",
      next: "/dashboard",
    });
  });

  it("sends a password-reset link to the new-password form", () => {
    expect(parse("token_hash=abc&type=recovery")?.next).toBe("/reset-password");
    expect(parse("token_hash=abc&type=recovery&next=/reset-password")?.next).toBe(
      "/reset-password",
    );
  });

  it("never redirects off the site", () => {
    expect(parse("token_hash=abc&type=email&next=https://evil.com")?.next).toBe("/dashboard");
    expect(parse("token_hash=abc&type=email&next=//evil.com")?.next).toBe("/dashboard");
  });

  it.each([
    ["confirm-signup.html", "email", "/dashboard"],
    ["reset-password.html", "recovery", "/reset-password"],
  ])("the %s email template links to a valid /auth/confirm URL", (file, type, next) => {
    const html = readFileSync(path.resolve(__dirname, "../../../supabase/templates", file), "utf8");
    // Every {{ … }} tag stays on one line (Supabase's Go templates).
    expect(html).not.toMatch(/\{\{[^}]*\n/);

    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map(([, href]) => href);
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) {
      const url = new URL(
        href.replace("{{ .SiteURL }}", "https://stayon.example").replace("{{ .TokenHash }}", "t"),
      );
      expect(url.pathname).toBe("/auth/confirm");
      expect(parseConfirmLink(url.searchParams)).toEqual({ tokenHash: "t", type, next });
    }
  });

  it("rejects links without a token or with an unknown type", () => {
    expect(parse("type=email")).toBeNull();
    expect(parse("token_hash=&type=email")).toBeNull();
    expect(parse("token_hash=abc")).toBeNull();
    expect(parse("token_hash=abc&type=sms")).toBeNull();
  });
});
