import { activeBlocks, blockedPagePath, buildDynamicRules, matchesDomain } from "./rules";
import { clearState, getState, setState } from "./storage";
import {
  AuthError,
  fetchEnabledRules,
  fetchTimezone,
  refreshSession,
  type Session,
  signInWithPassword,
  signOutRemote,
} from "./supabase";

/** Refresh the access token this long before it expires. */
const REFRESH_MARGIN_MS = 60_000;

/** A valid session (refreshed if it's about to expire), or null when signed out. */
async function getValidSession(): Promise<Session | null> {
  const { session } = await getState();
  if (!session) return null;
  if (session.expiresAt - Date.now() > REFRESH_MARGIN_MS) return session;

  try {
    const fresh = await refreshSession(session.refreshToken);
    await setState({ session: fresh });
    return fresh;
  } catch (error) {
    if (error instanceof AuthError) {
      // The refresh token is gone: the user has to sign in again.
      await signOut({ remote: false });
      return null;
    }
    throw error;
  }
}

/**
 * Turn the synced rules into declarativeNetRequest redirects for whatever is active now,
 * and send tabs already showing a blocked site to the blocked page.
 */
export async function applyBlocking(now: Date = new Date()): Promise<void> {
  const state = await getState();
  const blocks = state.session ? activeBlocks(state.rules, now, state.timeZone) : [];
  const addRules = buildDynamicRules(blocks);

  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  if (JSON.stringify(existing) !== JSON.stringify(addRules)) {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: existing.map((rule) => rule.id),
      addRules,
    });
  }
  await setState({ activeBlocks: blocks });

  if (blocks.length === 0) return;
  const tabs = await chrome.tabs.query({});
  for (const tab of tabs) {
    if (tab.id === undefined || !tab.url?.startsWith("http")) continue;
    const hostname = new URL(tab.url).hostname;
    const block = blocks.find((b) => matchesDomain(hostname, b.domain));
    if (block) {
      await chrome.tabs.update(tab.id, { url: chrome.runtime.getURL(blockedPagePath(block)) });
    }
  }
}

/** Download the user's enabled rules and timezone, then apply them. Keeps the cache when offline. */
export async function syncRules(): Promise<void> {
  try {
    const session = await getValidSession();
    if (session) {
      const [rules, timeZone] = await Promise.all([
        fetchEnabledRules(session),
        fetchTimezone(session),
      ]);
      await setState({
        rules,
        ...(timeZone ? { timeZone } : {}),
        lastSyncAt: Date.now(),
        lastError: null,
      });
    }
  } catch (error) {
    if (error instanceof AuthError) {
      await signOut({ remote: false });
    } else {
      // Offline: keep blocking with the last rules we had.
      await setState({ lastError: error instanceof Error ? error.message : String(error) });
    }
  }
  await applyBlocking();
}

export async function signIn(email: string, password: string): Promise<void> {
  const session = await signInWithPassword(email, password);
  await setState({ session, lastError: null });
  await syncRules();
}

export async function signOut({ remote = true }: { remote?: boolean } = {}): Promise<void> {
  const { session } = await getState();
  if (remote && session) await signOutRemote(session);
  await clearState();
  await applyBlocking();
}

export type Status = {
  signedIn: boolean;
  email: string | null;
  rulesCount: number;
  activeBlocks: { domain: string; until: string }[];
  lastSyncAt: number | null;
  lastError: string | null;
};

export async function getStatus(): Promise<Status> {
  const state = await getState();
  return {
    signedIn: state.session !== null,
    email: state.session?.email ?? null,
    rulesCount: state.rules.length,
    activeBlocks: state.activeBlocks,
    lastSyncAt: state.lastSyncAt,
    lastError: state.lastError,
  };
}
