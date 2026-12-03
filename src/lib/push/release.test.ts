import { afterEach, describe, expect, it, vi } from "vitest";

import { releasePushSubscription } from "./browser";

function setServiceWorker(value: unknown) {
  Object.defineProperty(navigator, "serviceWorker", { configurable: true, value });
}

afterEach(() => {
  Reflect.deleteProperty(navigator, "serviceWorker");
  vi.useRealTimers();
});

describe("releasePushSubscription", () => {
  it("unsubscribes this browser and returns its endpoint", async () => {
    const unsubscribe = vi.fn().mockResolvedValue(true);
    const subscription = { endpoint: "https://push.example/1", unsubscribe };
    setServiceWorker({
      getRegistration: async () => ({ pushManager: { getSubscription: async () => subscription } }),
    });
    expect(await releasePushSubscription()).toBe("https://push.example/1");
    expect(unsubscribe).toHaveBeenCalled();
  });

  it("returns null when push isn't on or isn't supported", async () => {
    expect(await releasePushSubscription()).toBeNull();
    setServiceWorker({ getRegistration: async () => undefined });
    expect(await releasePushSubscription()).toBeNull();
    setServiceWorker({
      getRegistration: async () => ({ pushManager: { getSubscription: async () => null } }),
    });
    expect(await releasePushSubscription()).toBeNull();
  });

  it("returns null instead of throwing", async () => {
    setServiceWorker({ getRegistration: () => Promise.reject(new Error("blocked")) });
    expect(await releasePushSubscription()).toBeNull();
  });

  it("gives up after the time limit", async () => {
    vi.useFakeTimers();
    setServiceWorker({ getRegistration: () => new Promise(() => {}) });
    const result = releasePushSubscription(3000);
    await vi.advanceTimersByTimeAsync(3000);
    expect(await result).toBeNull();
  });
});
