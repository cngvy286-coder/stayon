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

/*
 * "Is the extension here?" The page asks with a ping; the content script answers with a pong
 * carrying only the extension version. Used to hide the "install the extension" banner.
 */
export const EXTENSION_PING = { source: "stayon-web", type: "extension-ping" } as const;
const PONG = { source: "stayon-extension", type: "extension-pong" } as const;

export function pingExtension(): void {
  if (typeof window === "undefined") return;
  window.postMessage(EXTENSION_PING, window.location.origin);
}

export function isExtensionPing(data: unknown): boolean {
  if (typeof data !== "object" || data === null) return false;
  const message = data as Record<string, unknown>;
  return message.source === EXTENSION_PING.source && message.type === EXTENSION_PING.type;
}

export function extensionPong(version: string) {
  return { ...PONG, version };
}

/** The extension's answer, or null if `data` is something else. */
export function readExtensionPong(data: unknown): { version: string } | null {
  if (typeof data !== "object" || data === null) return null;
  const message = data as Record<string, unknown>;
  if (message.source !== PONG.source || message.type !== PONG.type) return null;
  return { version: typeof message.version === "string" ? message.version : "" };
}
