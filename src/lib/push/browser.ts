/** Browser helpers for Web Push (Task 4.3). Only call these in the browser. */

export const SERVICE_WORKER_URL = "/sw.js";

/** What this device can do, decided once the page is running in the browser. */
export type PushSupport =
  | "supported"
  /** iPhone / iPad Safari: push only works after "Thêm vào MH chính". */
  | "ios-needs-home-screen"
  | "unsupported";

type BrowserLike = {
  userAgent: string;
  maxTouchPoints: number;
  standalone: boolean;
  hasServiceWorker: boolean;
  hasPushManager: boolean;
  hasNotification: boolean;
};

export function isIos({
  userAgent,
  maxTouchPoints,
}: Pick<BrowserLike, "userAgent" | "maxTouchPoints">) {
  // iPadOS reports itself as a Mac, but Macs have no touch screen.
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

export function detectPushSupport(browser: BrowserLike): PushSupport {
  if (browser.hasServiceWorker && browser.hasPushManager && browser.hasNotification) {
    return "supported";
  }
  if (isIos(browser) && !browser.standalone) return "ios-needs-home-screen";
  return "unsupported";
}

/** Read the real browser for detectPushSupport. */
export function currentBrowser(): BrowserLike {
  const nav = navigator as Navigator & { standalone?: boolean };
  return {
    userAgent: nav.userAgent,
    maxTouchPoints: nav.maxTouchPoints ?? 0,
    standalone:
      nav.standalone === true || window.matchMedia?.("(display-mode: standalone)").matches === true,
    hasServiceWorker: "serviceWorker" in nav,
    hasPushManager: "PushManager" in window,
    hasNotification: "Notification" in window,
  };
}

/** VAPID public key (base64url) → bytes for pushManager.subscribe. */
export function urlBase64ToUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/**
 * Sign-out helper (Task 4.4): stop push on this browser and return its endpoint so the
 * server can forget the device too. Never throws and never waits longer than `timeoutMs`:
 * returns null when push isn't on, isn't supported, fails, or takes too long.
 */
export async function releasePushSubscription(timeoutMs = 3000): Promise<string | null> {
  const release = async () => {
    if (!("serviceWorker" in navigator)) return null;
    const registration = await navigator.serviceWorker.getRegistration("/");
    const subscription = await registration?.pushManager?.getSubscription();
    if (!subscription) return null;
    const endpoint = subscription.endpoint;
    await subscription.unsubscribe();
    return endpoint;
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs);
  });
  try {
    return await Promise.race([release().catch(() => null), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
