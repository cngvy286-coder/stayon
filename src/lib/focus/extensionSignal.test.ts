import { afterEach, describe, expect, it, vi } from "vitest";

import { RULES_CHANGED_SIGNAL, isRulesChangedSignal, notifyExtension } from "./extensionSignal";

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
