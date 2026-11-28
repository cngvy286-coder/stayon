import type { Request, Response } from "./messages";
import { applyBlocking, getStatus, signIn, signOut, syncRules } from "./sync";

/**
 * Service worker. Chrome may stop it at any time; alarms wake it up:
 * - every minute: re-check which rules are active (a window may have just started or ended)
 * - every 5 minutes: download rule changes made on the website (fallback; the STAYON site also
 *   asks for an instant sync through the content script whenever a rule changes)
 */
const TICK = "stayon-tick";
const SYNC = "stayon-sync";

let syncing: Promise<void> | null = null;

/** One sync at a time: a request that arrives while one runs waits for it instead. */
function syncOnce(): Promise<void> {
  syncing ??= syncRules().finally(() => {
    syncing = null;
  });
  return syncing;
}

async function start() {
  await chrome.alarms.create(TICK, { periodInMinutes: 1 });
  await chrome.alarms.create(SYNC, { periodInMinutes: 5 });
  await syncOnce();
}

chrome.runtime.onInstalled.addListener(() => void start());
chrome.runtime.onStartup.addListener(() => void start());

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === TICK) void applyBlocking();
  if (alarm.name === SYNC) void syncOnce();
});

async function handle(message: Request): Promise<Response> {
  try {
    if (message.type === "signIn") await signIn(message.email, message.password);
    if (message.type === "signOut") await signOut();
    if (message.type === "sync") await syncOnce();
    return { ok: true, status: await getStatus() };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Có lỗi xảy ra. Vui lòng thử lại.",
      status: await getStatus(),
    };
  }
}

chrome.runtime.onMessage.addListener((message: Request, _sender, sendResponse) => {
  void handle(message).then(sendResponse);
  return true; // keep the channel open for the async response
});
