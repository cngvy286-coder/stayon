import type { Request, Response } from "./messages";
import { applyBlocking, getStatus, signIn, signOut, syncRules } from "./sync";

/**
 * Service worker. Chrome may stop it at any time; alarms wake it up:
 * - every minute: re-check which rules are active (a window may have just started or ended)
 * - every 5 minutes: download rule changes made on the website
 */
const TICK = "stayon-tick";
const SYNC = "stayon-sync";

async function start() {
  await chrome.alarms.create(TICK, { periodInMinutes: 1 });
  await chrome.alarms.create(SYNC, { periodInMinutes: 5 });
  await syncRules();
}

chrome.runtime.onInstalled.addListener(() => void start());
chrome.runtime.onStartup.addListener(() => void start());

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === TICK) void applyBlocking();
  if (alarm.name === SYNC) void syncRules();
});

async function handle(message: Request): Promise<Response> {
  try {
    if (message.type === "signIn") await signIn(message.email, message.password);
    if (message.type === "signOut") await signOut();
    if (message.type === "sync") await syncRules();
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
