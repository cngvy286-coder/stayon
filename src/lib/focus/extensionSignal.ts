/**
 * Tells the STAYON Focus Chrome extension that the block rules changed, so it syncs at once
 * instead of waiting for its 5-minute background sync.
 *
 * The page posts a message to itself; the extension's content script (which runs only on the
 * STAYON site) hears it and asks the extension to sync. Without the extension nothing listens,
 * so this is harmless. The message carries no data — the extension re-downloads the rules itself.
 */
export const RULES_CHANGED_SIGNAL = { source: "stayon-web", type: "rules-changed" } as const;

export function notifyExtension(): void {
  if (typeof window === "undefined") return;
  window.postMessage(RULES_CHANGED_SIGNAL, window.location.origin);
}

export function isRulesChangedSignal(data: unknown): boolean {
  if (typeof data !== "object" || data === null) return false;
  const message = data as Record<string, unknown>;
  return (
    message.source === RULES_CHANGED_SIGNAL.source && message.type === RULES_CHANGED_SIGNAL.type
  );
}
