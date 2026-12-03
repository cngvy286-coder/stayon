import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PushSettings } from "./PushSettings";

// The real Server Actions talk to Supabase; tests decide what they return.
const actions = vi.hoisted(() => ({
  savePushSubscription: vi.fn(),
  removePushSubscription: vi.fn(),
}));
vi.mock("@/app/(app)/settings/actions", () => actions);

const KEY = "AQID"; // any base64url string works for the fake push manager

type FakeSubscription = {
  endpoint: string;
  toJSON: () => unknown;
  unsubscribe: ReturnType<typeof vi.fn>;
};

function fakeSubscription(): FakeSubscription {
  const endpoint = "https://push.example/device-1";
  return {
    endpoint,
    toJSON: () => ({ endpoint, keys: { p256dh: "k", auth: "a" } }),
    unsubscribe: vi.fn().mockResolvedValue(true),
  };
}

let existing: FakeSubscription | null;
let pushManager: { getSubscription: ReturnType<typeof vi.fn>; subscribe: ReturnType<typeof vi.fn> };
let serviceWorker: {
  getRegistration: ReturnType<typeof vi.fn>;
  register: ReturnType<typeof vi.fn>;
  ready: Promise<unknown>;
};
let requestPermission: ReturnType<typeof vi.fn>;
const originalUserAgent = navigator.userAgent;

function setPermission(value: NotificationPermission) {
  Object.defineProperty(window, "Notification", {
    configurable: true,
    value: Object.assign(function Notification() {}, { permission: value, requestPermission }),
  });
}

function setUserAgent(value: string) {
  Object.defineProperty(navigator, "userAgent", { configurable: true, value });
}

beforeEach(() => {
  existing = null;
  pushManager = {
    getSubscription: vi.fn(async () => existing),
    subscribe: vi.fn(async () => {
      existing = fakeSubscription();
      return existing;
    }),
  };
  const registration = { pushManager };
  serviceWorker = {
    getRegistration: vi.fn(async () => registration),
    register: vi.fn(async () => registration),
    ready: Promise.resolve(registration),
  };
  Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: serviceWorker });
  Object.defineProperty(window, "PushManager", {
    configurable: true,
    value: function PushManager() {},
  });
  requestPermission = vi.fn(async () => "granted");
  setPermission("default");
  actions.savePushSubscription.mockReset().mockResolvedValue({ ok: true });
  actions.removePushSubscription.mockReset().mockResolvedValue({ ok: true });
});

afterEach(() => {
  setUserAgent(originalUserAgent);
  Reflect.deleteProperty(navigator, "serviceWorker");
  Reflect.deleteProperty(window, "PushManager");
  Reflect.deleteProperty(window, "Notification");
});

describe("PushSettings", () => {
  it("explains when the server has no VAPID key yet", async () => {
    render(<PushSettings vapidPublicKey="" />);
    expect(await screen.findByText(/chưa được cấu hình/)).toBeInTheDocument();
  });

  it("guides iPhone Safari users to add STAYON to the home screen", async () => {
    setUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari/604.1");
    Reflect.deleteProperty(window, "PushManager");
    render(<PushSettings vapidPublicKey={KEY} />);
    expect(await screen.findByText(/Thêm vào MH chính/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("turns push on: asks permission, subscribes and saves the device", async () => {
    const user = userEvent.setup();
    render(<PushSettings vapidPublicKey={KEY} />);

    await user.click(
      await screen.findByRole("button", { name: "Bật nhắc nhở khi đã đóng STAYON" }),
    );

    expect(await screen.findByText(/Đã bật/)).toBeInTheDocument();
    expect(screen.getByText("Đang bật")).toBeInTheDocument();
    expect(requestPermission).toHaveBeenCalled();
    expect(serviceWorker.register).toHaveBeenCalledWith("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
    expect(pushManager.subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: new Uint8Array([1, 2, 3]),
    });
    expect(actions.savePushSubscription).toHaveBeenCalledWith({
      endpoint: "https://push.example/device-1",
      keys: { p256dh: "k", auth: "a" },
    });
  });

  it("explains how to unblock when permission is refused", async () => {
    requestPermission.mockResolvedValue("denied");
    const user = userEvent.setup();
    render(<PushSettings vapidPublicKey={KEY} />);

    await user.click(
      await screen.findByRole("button", { name: "Bật nhắc nhở khi đã đóng STAYON" }),
    );

    expect(await screen.findByText(/Thông báo đang bị chặn/)).toBeInTheDocument();
    expect(pushManager.subscribe).not.toHaveBeenCalled();
  });

  it("undoes the browser subscription when saving fails", async () => {
    actions.savePushSubscription.mockResolvedValue({ ok: false, message: "Không lưu được." });
    const user = userEvent.setup();
    render(<PushSettings vapidPublicKey={KEY} />);

    await user.click(
      await screen.findByRole("button", { name: "Bật nhắc nhở khi đã đóng STAYON" }),
    );

    expect(await screen.findByText("Không lưu được.")).toBeInTheDocument();
    expect(existing?.unsubscribe).toHaveBeenCalled();
    expect(screen.getByText("Đang tắt")).toBeInTheDocument();
  });

  it("shows an enabled device and turns it off", async () => {
    existing = fakeSubscription();
    setPermission("granted");
    const user = userEvent.setup();
    render(<PushSettings vapidPublicKey={KEY} />);

    expect(await screen.findByText("Đang bật")).toBeInTheDocument();
    // Re-saved quietly so the server knows this device belongs to the signed-in account.
    expect(actions.savePushSubscription).toHaveBeenCalled();

    const subscription = existing;
    await user.click(screen.getByRole("button", { name: "Tắt trên thiết bị này" }));

    expect(await screen.findByText("Đang tắt")).toBeInTheDocument();
    expect(actions.removePushSubscription).toHaveBeenCalledWith("https://push.example/device-1");
    expect(subscription.unsubscribe).toHaveBeenCalled();
  });
});
