import type { EmailOtpType } from "@supabase/supabase-js";

import { DEFAULT_SIGNED_IN_PATH, safeNextPath } from "./routes";

/**
 * Email links that work on any device or browser:
 *   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=…&next=…
 * Unlike the PKCE link ({{ .ConfirmationURL }} → /auth/callback?code=…), nothing has to be
 * stored in the browser that asked for the email, so opening it on a phone works too.
 */

/** The link types the STAYON email templates use. */
const LINK_TYPES = ["email", "signup", "recovery", "invite", "magiclink", "email_change"] as const;

export type ConfirmLink = { tokenHash: string; type: EmailOtpType; next: string };

/** Read and check the link's query string; null when something is missing or unknown. */
export function parseConfirmLink(params: URLSearchParams): ConfirmLink | null {
  const tokenHash = params.get("token_hash")?.trim();
  const type = params.get("type");
  if (!tokenHash || !type || !(LINK_TYPES as readonly string[]).includes(type)) return null;

  // A password-reset link goes to the new-password form unless the email says otherwise.
  const fallback = type === "recovery" ? "/reset-password" : DEFAULT_SIGNED_IN_PATH;
  const next = params.get("next");
  return { tokenHash, type, next: next ? safeNextPath(next) : fallback };
}
