import { describe, expect, it } from "vitest";

import { buildOnboarding } from "./steps";

const NONE = { hasEvent: false, hasTask: false, hasFocusSession: false, notificationsOn: false };

describe("buildOnboarding", () => {
  it("lists the four steps in order, none done for a new user", () => {
    const result = buildOnboarding(NONE);

    expect(result.steps.map((step) => step.id)).toEqual([
      "event",
      "task",
      "notifications",
      "focus",
    ]);
    expect(result.steps.every((step) => !step.done)).toBe(true);
    expect(result).toMatchObject({ doneCount: 0, total: 4, complete: false });
  });

  it("ticks each step from its own fact", () => {
    const result = buildOnboarding({ ...NONE, hasEvent: true, notificationsOn: true });

    expect(result.steps.filter((step) => step.done).map((step) => step.id)).toEqual([
      "event",
      "notifications",
    ]);
    expect(result.doneCount).toBe(2);
    expect(result.complete).toBe(false);
  });

  it("is complete when every step is done", () => {
    const result = buildOnboarding({
      hasEvent: true,
      hasTask: true,
      hasFocusSession: true,
      notificationsOn: true,
    });

    expect(result).toMatchObject({ doneCount: 4, complete: true });
  });

  it("links every step to a page in the app", () => {
    for (const step of buildOnboarding(NONE).steps) {
      expect(step.href.startsWith("/")).toBe(true);
    }
  });
});
