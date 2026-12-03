import { createClient } from "@supabase/supabase-js";

import { getSupabaseEnv } from "./env";

/**
 * Supabase client with the SECRET key: bypasses RLS. Server only, and only for jobs that
 * must read several users' data (the push sender, Task 4.3). Never send it to the browser.
 */
export function createAdminClient(secretKey: string) {
  const { url } = getSupabaseEnv();
  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export type AdminClient = ReturnType<typeof createAdminClient>;
