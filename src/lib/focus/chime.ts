/**
 * The end-of-phase chime for the Pomodoro timer, generated with the Web Audio API
 * (no audio file): a soft two-note bell repeated for about 7 seconds, then silence.
 * Silent where Web Audio is missing.
 */

type ContextFactory = () => AudioContext;

const defaultFactory: ContextFactory = () => new AudioContext();

const NOTES = [880, 1318.5]; // A5, E6
/** How many times the two-note bell rings, and how far apart (seconds). */
export const CHIME_REPEATS = 4;
const REPEAT_GAP = 1.8;
const NOTE_GAP = 0.25;
const RING_SECONDS = 1.5;
/** Total length of the chime in milliseconds (about 7 seconds). */
export const CHIME_MS = Math.round(
  ((CHIME_REPEATS - 1) * REPEAT_GAP + NOTE_GAP + RING_SECONDS) * 1000,
);

/** Whether this browser can generate sound at all. */
export function audioSupported(): boolean {
  return typeof window !== "undefined" && typeof window.AudioContext === "function";
}

export function playChime(createContext: ContextFactory = defaultFactory): void {
  if (createContext === defaultFactory && !audioSupported()) return;
  const ctx = createContext();
  for (let repeat = 0; repeat < CHIME_REPEATS; repeat++) {
    // Each ring a little softer, so it fades out instead of stopping abruptly.
    const volume = 0.25 * (1 - repeat / (CHIME_REPEATS + 1));
    NOTES.forEach((frequency, i) => {
      const at = ctx.currentTime + repeat * REPEAT_GAP + i * NOTE_GAP;
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = frequency;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(volume, at + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, at + RING_SECONDS);
      osc.connect(env).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + RING_SECONDS + 0.1);
    });
  }
  setTimeout(() => void ctx.close(), CHIME_MS + 500);
}
