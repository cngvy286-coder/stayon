/**
 * A short two-note chime for the end of a Pomodoro phase, generated with the Web Audio API
 * (no audio file). Silent where Web Audio is missing.
 */

type ContextFactory = () => AudioContext;

const defaultFactory: ContextFactory = () => new AudioContext();

/** Whether this browser can generate sound at all. */
export function audioSupported(): boolean {
  return typeof window !== "undefined" && typeof window.AudioContext === "function";
}

export function playChime(createContext: ContextFactory = defaultFactory): void {
  if (createContext === defaultFactory && !audioSupported()) return;
  const ctx = createContext();
  const notes = [880, 1318.5]; // A5, E6
  notes.forEach((frequency, i) => {
    const at = ctx.currentTime + i * 0.25;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = frequency;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(0.25, at + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, at + 1.2);
    osc.connect(env).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 1.3);
  });
  setTimeout(() => void ctx.close(), 2000);
}
