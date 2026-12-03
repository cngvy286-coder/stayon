import { type NextRequest, NextResponse } from "next/server";

import { parseConfirmLink } from "@/lib/auth/confirmLink";
import { createClient } from "@/lib/supabase/server";

/**
 * Links in STAYON's emails land here (templates in supabase/templates/):
 * - sign-up confirmation: /auth/confirm?token_hash=…&type=email                        → /dashboard
 * - password reset:       /auth/confirm?token_hash=…&type=recovery&next=/reset-password → /reset-password
 * verifyOtp checks the token with Supabase and sets the session cookies. Works in any browser,
 * unlike /auth/callback (PKCE), which is kept for links sent before the templates changed.
 */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const link = parseConfirmLink(searchParams);
  if (!link) {
    return NextResponse.redirect(`${origin}/login?error=link_invalid`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type: link.type, token_hash: link.tokenHash });
  if (error) {
    // Used already, or older than the link lifetime: ask for a new one.
    const reason = error.code === "otp_expired" ? "link_expired" : "link_invalid";
    return NextResponse.redirect(`${origin}/login?error=${reason}`);
  }

  return NextResponse.redirect(`${origin}${link.next}`);
}
