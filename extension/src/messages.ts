import type { Status } from "./sync";

/** Messages the popup sends to the background service worker. */
export type Request =
  | { type: "status" }
  | { type: "sync" }
  | { type: "signIn"; email: string; password: string }
  | { type: "signOut" };

export type Response = { ok: true; status: Status } | { ok: false; error: string; status: Status };
