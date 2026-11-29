import { extensionPong, isExtensionPing, isRulesChangedSignal } from "@/lib/focus/extensionSignal";

/**
 * Handles a window message on the STAYON site: when the page says the rules changed,
 * ask the background to sync. Messages from other frames or origins are ignored.
 */
export function relayRulesChanged(
  event: Pick<MessageEvent, "source" | "origin" | "data">,
  win: { location: { origin: string } },
  requestSync: () => void,
): boolean {
  if (event.source !== win || event.origin !== win.location.origin) return false;
  if (!isRulesChangedSignal(event.data)) return false;
  requestSync();
  return true;
}

/**
 * Answers the STAYON page's "is the extension here?" ping with the extension version only.
 * Pings from other frames or origins are ignored.
 */
export function answerPing(
  event: Pick<MessageEvent, "source" | "origin" | "data">,
  win: { location: { origin: string } },
  version: string,
  reply: (message: ReturnType<typeof extensionPong>) => void,
): boolean {
  if (event.source !== win || event.origin !== win.location.origin) return false;
  if (!isExtensionPing(event.data)) return false;
  reply(extensionPong(version));
  return true;
}
