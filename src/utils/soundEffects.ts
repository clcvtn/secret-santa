/**
 * Gentle nostalgic music-box / celesta chimes synthesized via Web Audio API.
 * Zero external audio files required; respects user's sound toggle silently.
 */

let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playMusicBoxNote(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  volume: number,
) {
  const now = ctx.currentTime + startOffset;

  // Fundamental sine + gentle bell overtone
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain = ctx.createGain();

  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(freq, now);

  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(freq * 2, now);

  const overtoneGain = ctx.createGain();
  overtoneGain.gain.setValueAtTime(0.18, now);
  overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.45);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc1.connect(gain);
  osc2.connect(overtoneGain);
  overtoneGain.connect(gain);
  gain.connect(ctx.destination);

  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + duration + 0.05);
  osc2.stop(now + duration + 0.05);
}

/** Tiny soft celesta chime when adding a name or idea */
export function playBellTick(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;
  playMusicBoxNote(ctx, 1046.5, 0, 0.42, 0.045); // C6
}

/** Warm shuffling music-box step during the draw ceremony */
const MUSIC_BOX_SCALE = [523.25, 659.25, 783.99, 987.77, 1046.5, 1174.66, 1318.51];

export function playShuffleChime(enabled: boolean, step: number): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;
  const freq = MUSIC_BOX_SCALE[step % MUSIC_BOX_SCALE.length];
  playMusicBoxNote(ctx, freq, 0, 0.35, 0.032);
}

/** Nostalgic 5-note Christmas music-box cadence when all envelopes are sealed */
export function playDrawCompleteFanfare(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;
  const notes = [
    { f: 659.25, t: 0, d: 0.7 },    // E5
    { f: 783.99, t: 0.12, d: 0.7 }, // G5
    { f: 987.77, t: 0.24, d: 0.7 }, // B5
    { f: 1046.5, t: 0.38, d: 1.1 }, // C6
    { f: 1318.51, t: 0.52, d: 1.4 }, // E6
  ];
  for (const n of notes) {
    playMusicBoxNote(ctx, n.f, n.t, n.d, 0.045);
  }
}

/** Shimmering warm chord when breaking a crimson wax seal */
export function playWaxSealOpen(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;
  const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
  chord.forEach((freq, i) => {
    playMusicBoxNote(ctx, freq, i * 0.065, 1.35, 0.04);
  });
}
