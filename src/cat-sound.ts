let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined" || typeof AudioContext === "undefined") return null;
  if (!audioCtx) {
    audioCtx = new AudioContext();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Synthesizes a soft, gentle cat "meow" formant chirp using WebAudio (zero external audio files).
 */
export function playMeow(pitchScale = 1, volume = 0.085): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = "triangle";
  osc.frequency.setValueAtTime(520 * pitchScale, now);
  osc.frequency.exponentialRampToValueAtTime(790 * pitchScale, now + 0.11);
  osc.frequency.exponentialRampToValueAtTime(460 * pitchScale, now + 0.34);

  filter.type = "bandpass";
  filter.frequency.setValueAtTime(1100 * pitchScale, now);
  filter.Q.setValueAtTime(2.2, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.38);
}

/**
 * Plays an energetic triple-meow + chime alarm when a Focus/Pomodoro timer completes
 * so Davood clearly gets the user's attention.
 */
export function playAlarmMeows(): void {
  playChime();
  playMeow(1.05, 0.13);
  setTimeout(() => playMeow(1.16, 0.14), 420);
  setTimeout(() => playMeow(1.0, 0.14), 860);
}

/**
 * Synthesizes a warm, subtle purring vibration when Davood is petted.
 */
export function playPurr(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const gain = ctx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(58, now);

  lfo.type = "sine";
  lfo.frequency.setValueAtTime(24, now);
  lfoGain.gain.setValueAtTime(0.035, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.055, now + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

  lfo.connect(lfoGain);
  lfoGain.connect(gain.gain);
  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  lfo.start(now);
  osc.stop(now + 0.5);
  lfo.stop(now + 0.5);
}

/**
 * Gentle two-note bell chime for Pomodoro break alerts.
 */
export function playChime(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  [659.25, 880].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = now + idx * 0.14;
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.075, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.48);
  });
}
