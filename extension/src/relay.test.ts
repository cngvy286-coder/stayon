import { describe, expect, it, vi } from "vitest";

import { EXTENSION_PING, RULES_CHANGED_SIGNAL } from "@/lib/focus/extensionSignal";

import { answerPing, relayRulesChanged } from "./relay";

const win = { location: { origin: "https://stayon-vert.vercel.app" } };

describe("relayRulesChanged", () => {
  it("asks for a sync when the STAYON page signals a change", () => {
    const sync = vi.fn();
    const event = { source: win, origin: win.location.origin, data: RULES_CHANGED_SIGNAL };
    expect(relayRulesChanged(event as never, win, sync)).toBe(true);
    expect(sync).toHaveBeenCalledOnce();
  });

  it("ignores other frames, other origins and other messages", () => {
    const sync = vi.fn();
    const base = { source: win, origin: win.location.origin, data: RULES_CHANGED_SIGNAL };
    relayRulesChanged({ ...base, source: {} } as never, win, sync);
    relayRulesChanged({ ...base, origin: "https://evil.example" } as never, win, sync);
    relayRulesChanged({ ...base, data: { type: "rules-changed" } } as never, win, sync);
    expect(sync).not.toHaveBeenCalled();
  });
});

describe("answerPing", () => {
  it("answers the STAYON page's ping with the version only", () => {
    const reply = vi.fn();
    const event = { source: win, origin: win.location.origin, data: EXTENSION_PING };
    expect(answerPing(event as never, win, "0.2.0", reply)).toBe(true);
    expect(reply).toHaveBeenCalledWith({
      source: "stayon-extension",
      type: "extension-pong",
      version: "0.2.0",
    });
  });

  it("ignores pings from other frames or origins, and other messages", () => {
    const reply = vi.fn();
    const base = { source: win, origin: win.location.origin, data: EXTENSION_PING };
    answerPing({ ...base, source: {} } as never, win, "0.2.0", reply);
    answerPing({ ...base, origin: "https://evil.example" } as never, win, "0.2.0", reply);
    answerPing({ ...base, data: RULES_CHANGED_SIGNAL } as never, win, "0.2.0", reply);
    expect(reply).not.toHaveBeenCalled();
  });
});
