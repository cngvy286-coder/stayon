import { describe, expect, it } from "vitest";

import { AUTO_SCROLL_MAX, autoScrollSpeed } from "./dragAutoScroll";

describe("autoScrollSpeed", () => {
  it("does not scroll in the middle of the screen", () => {
    expect(autoScrollSpeed(400, 800)).toBe(0);
    expect(autoScrollSpeed(80, 800)).toBe(0);
    expect(autoScrollSpeed(720, 800)).toBe(0);
  });

  it("scrolls up near the top, faster closer to the edge", () => {
    expect(autoScrollSpeed(60, 800)).toBeLessThan(0);
    expect(autoScrollSpeed(10, 800)).toBeLessThan(autoScrollSpeed(60, 800));
    expect(autoScrollSpeed(0, 800)).toBe(-AUTO_SCROLL_MAX);
  });

  it("scrolls down near the bottom, faster closer to the edge", () => {
    expect(autoScrollSpeed(740, 800)).toBeGreaterThan(0);
    expect(autoScrollSpeed(790, 800)).toBeGreaterThan(autoScrollSpeed(740, 800));
    expect(autoScrollSpeed(800, 800)).toBe(AUTO_SCROLL_MAX);
  });

  it("never goes past the maximum, even outside the window", () => {
    expect(autoScrollSpeed(-50, 800)).toBe(-AUTO_SCROLL_MAX);
    expect(autoScrollSpeed(900, 800)).toBe(AUTO_SCROLL_MAX);
  });

  it("uses a smaller edge on a very short screen", () => {
    // 200px tall: the edge zone is 50px, so 100px is the middle.
    expect(autoScrollSpeed(100, 200)).toBe(0);
    expect(autoScrollSpeed(10, 200)).toBeLessThan(0);
  });

  it("is 0 for an empty viewport", () => {
    expect(autoScrollSpeed(0, 0)).toBe(0);
  });
});
