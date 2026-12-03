import { describe, expect, it } from "vitest";

import { detectPushSupport, isIos, urlBase64ToUint8Array } from "./browser";

const chrome = {
  userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0",
  maxTouchPoints: 0,
  standalone: false,
  hasServiceWorker: true,
  hasPushManager: true,
  hasNotification: true,
};
const iphoneSafari = {
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari/604.1",
  maxTouchPoints: 5,
  standalone: false,
  hasServiceWorker: true,
  hasPushManager: false,
  hasNotification: false,
};

describe("detectPushSupport", () => {
  it("supports desktop Chrome", () => {
    expect(detectPushSupport(chrome)).toBe("supported");
  });

  it("asks iPhone Safari users to add STAYON to the home screen", () => {
    expect(detectPushSupport(iphoneSafari)).toBe("ios-needs-home-screen");
  });

  it("supports the iPhone home-screen app", () => {
    expect(
      detectPushSupport({
        ...iphoneSafari,
        standalone: true,
        hasPushManager: true,
        hasNotification: true,
      }),
    ).toBe("supported");
  });

  it("reports old browsers as unsupported", () => {
    expect(detectPushSupport({ ...chrome, hasPushManager: false })).toBe("unsupported");
  });

  it("recognises iPadOS, which looks like a Mac", () => {
    expect(
      isIos({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", maxTouchPoints: 5 }),
    ).toBe(true);
    expect(
      isIos({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", maxTouchPoints: 0 }),
    ).toBe(false);
  });
});

describe("urlBase64ToUint8Array", () => {
  it("decodes base64url without padding", () => {
    expect([...urlBase64ToUint8Array("-_8")]).toEqual([0xfb, 0xff]);
    expect([...urlBase64ToUint8Array("AQID")]).toEqual([1, 2, 3]);
  });
});
