import type { ActiveBlock, SyncedRule } from "./rules";
import type { Session } from "./supabase";

/** Everything the extension keeps between runs, in chrome.storage.local (this device only). */
export type ExtensionState = {
  session: Session | null;
  rules: SyncedRule[];
  timeZone: string;
  activeBlocks: ActiveBlock[];
  /** Epoch ms of the last successful sync. */
  lastSyncAt: number | null;
  /** Message of the last failed sync, shown in the popup. */
  lastError: string | null;
};

export const DEFAULT_STATE: ExtensionState = {
  session: null,
  rules: [],
  timeZone: "Asia/Ho_Chi_Minh",
  activeBlocks: [],
  lastSyncAt: null,
  lastError: null,
};

const KEY = "stayon";

export async function getState(): Promise<ExtensionState> {
  const stored = (await chrome.storage.local.get(KEY))[KEY] as Partial<ExtensionState> | undefined;
  return { ...DEFAULT_STATE, ...stored };
}

export async function setState(changes: Partial<ExtensionState>): Promise<ExtensionState> {
  const next = { ...(await getState()), ...changes };
  await chrome.storage.local.set({ [KEY]: next });
  return next;
}

export async function clearState(): Promise<void> {
  await chrome.storage.local.remove(KEY);
}
