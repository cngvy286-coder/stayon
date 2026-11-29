import { afterEach, describe, expect, it, vi } from "vitest";

import {
  EXTENSION_PING,
  RULES_CHANGED_SIGNAL,
  extensionPong,
  isExtensionPing,
  isRulesChangedSignal,
  notifyExtension,
  pingExtension,
  readExtensionPong,
} from "./extensionSignal";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("notifyExtension", () => {
  it("posts the rules-changed signal to this page only", () => {
    const post = vi.spyOn(window, "postMessage").mockImplementation(() => {});
    notifyExtension();
    expect(post).toHaveBeenCalledWith(RULES_CHANGED_SIGNAL, window.location.origin);
  });
});

describe("isRulesChangedSignal", () => {
  it("accepts only the STAYON signal", () => {
    expect(isRulesChangedSignal({ source: "stayon-web", type: "rules-changed" })).toBe(true);
    expect(isRulesChangedSignal({ source: "other", type: "rules-changed" })).toBe(false);
    expect(isRulesChangedSignal({ source: "stayon-web", type: "sync" })).toBe(false);
    expect(isRulesChangedSignal("rules-changed")).toBe(false);
    expect(isRulesChangedSignal(null)).toBe(false);
  });
});

describe("extension ping / pong", () => {
  it("pings this page only", () => {
    const post = vi.spyOn(window, "postMessage").mockImplementation(() => {});
    pingExtension();
    expect(post).toHaveBeenCalledWith(EXTENSION_PING, window.location.origin);
    expect(isExtensionPing(EXTENSION_PING)).toBe(true);
    expect(isExtensionPing({ source: "stayon-web", type: "rules-changed" })).toBe(false);
  });

  it("reads the extension's answer and nothing else", () => {
    expect(readExtensionPong(extensionPong("0.2.0"))).toEqual({ version: "0.2.0" });
    expect(readExtensionPong({ source: "stayon-extension", type: "extension-pong" })).toEqual({
      version: "",
    });
    expect(readExtensionPong(EXTENSION_PING)).toBeNull();
    expect(readExtensionPong({ source: "other", type: "extension-pong" })).toBeNull();
    expect(readExtensionPong(null)).toBeNull();
  });
});
