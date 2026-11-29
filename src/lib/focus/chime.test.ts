import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { playChime } from "./chime";

/** Just enough of the Web Audio API to see what the chime creates. */
function fakeContext() {
  const param = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  });
  const node = () => ({ connect: vi.fn((target: unknown) => target) });
  const oscillators: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = [];
  const ctx = {
    currentTime: 0,
    destination: node(),
    close: vi.fn(async () => {}),
    createOscillator: () => {
      const osc = { ...node(), type: "", frequency: param(), start: vi.fn(), stop: vi.fn() };
      oscillators.push(osc);
      return osc;
    },
    createGain: () => ({ ...node(), gain: param() }),
  };
  return { ctx, oscillators };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("playChime", () => {
  it("plays two notes and then frees the audio context", () => {
    const { ctx, oscillators } = fakeContext();
    playChime(() => ctx as unknown as AudioContext);

    expect(oscillators).toHaveLength(2);
    expect(oscillators.every((osc) => osc.start.mock.calls.length === 1)).toBe(true);
    vi.advanceTimersByTime(2000);
    expect(ctx.close).toHaveBeenCalled();
  });

  it("stays silent where Web Audio is missing", () => {
    expect(() => playChime()).not.toThrow();
  });
});
