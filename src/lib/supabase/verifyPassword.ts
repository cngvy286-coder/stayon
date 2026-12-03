import { createClient } from "@supabase/supabase-js";

import { getSupabaseEnv } from "./env";

export type PasswordCheck = { ok: true } | { ok: false; code: string | undefined };

/**
 * Check an account's password without touching the browser's session (server-only).
 *
 * Signs in on a throwaway client that keeps nothing (no cookies, no storage), then
 * signs that extra session out again so it doesn't linger on the server.
 */
export async function verifyPassword(email: string, password: string): Promise<PasswordCheck> {
  const { url, publishableKey } = getSupabaseEnv();
  const supabase = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { ok: false, code: error.code };

  // "local" ends only this throwaway session; the user's real session stays signed in.
  await supabase.auth.signOut({ scope: "local" });
  return { ok: true };
}
