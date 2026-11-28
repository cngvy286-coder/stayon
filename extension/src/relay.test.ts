import { describe, expect, it, vi } from "vitest";

import { RULES_CHANGED_SIGNAL } from "@/lib/focus/extensionSignal";

import { relayRulesChanged } from "./relay";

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
