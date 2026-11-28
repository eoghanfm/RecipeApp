type WebkitWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (sharedAudioContext) return sharedAudioContext;

  const AudioCtx =
    window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
  if (!AudioCtx) return null;

  sharedAudioContext = new AudioCtx();
  return sharedAudioContext;
}

/**
 * Must be called synchronously inside a user gesture handler (e.g., clicking
 * "Start Timer") so iOS Safari and Android Chrome unlock Web Audio playback.
 */
export function unlockTimerAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {
      // Ignore autoplay errors if browser blocks audio
    });
  }
}

/**
 * Plays a clean 3-tone kitchen timer chime using Web Audio oscillators
 * (no external audio assets required).
 */
export function playTimerChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime;
  // Bright, gentle C6 - E6 - G6 arpeggio chime
  const notes = [1046.5, 1318.5, 1567.98];

  notes.forEach((frequency, index) => {
    const start = now + index * 0.14;
    const duration = 0.42;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(frequency, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.22, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + duration + 0.02);
  });
}

/**
 * Plays a shorter, softer 2-tone chime when the user taps "Done" on a timer.
 */
export function playCompletionChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime;
  const notes = [783.99, 1046.5]; // Soft G5 -> C6

  notes.forEach((frequency, index) => {
    const start = now + index * 0.08;
    const duration = 0.2;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(frequency, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.11, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + duration + 0.02);
  });
}
