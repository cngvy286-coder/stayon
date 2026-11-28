/**
 * Build-time settings, injected by scripts/build-extension.mjs (esbuild `define`) from .env.local.
 * The Supabase key is the publishable key: safe to ship, data is protected by RLS.
 */
export const SUPABASE_URL = (process.env.STAYON_SUPABASE_URL ?? "").replace(/\/$/, "");
export const SUPABASE_KEY = process.env.STAYON_SUPABASE_KEY ?? "";
/** The STAYON web app, opened from the popup and the blocked page. */
export const APP_URL = (process.env.STAYON_APP_URL ?? "https://stayon-vert.vercel.app").replace(
  /\/$/,
  "",
);
