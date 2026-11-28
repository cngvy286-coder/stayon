import { isRulesChangedSignal } from "@/lib/focus/extensionSignal";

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
