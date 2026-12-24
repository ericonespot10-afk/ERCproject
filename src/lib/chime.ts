"use client";

/**
 * Soft confirmation chimes synthesised with the Web Audio API — no audio files, works offline.
 * The AudioContext is created lazily inside a tap handler so browsers allow playback.
 */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(ac: AudioContext, freq: number, start: number, duration: number, peak: number) {
  const osc = ac.createOscillator();
  const overtone = ac.createOscillator();
  const gain = ac.createGain();
  const overGain = ac.createGain();
  osc.type = "sine";
  overtone.type = "sine";
  osc.frequency.value = freq;
  overtone.frequency.value = freq * 2;
  overGain.gain.value = 0.18;
  // Gentle bell envelope: quick soft attack, long exponential decay.
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  overtone.connect(overGain).connect(gain);
  gain.connect(ac.destination);
  osc.start(start);
  overtone.start(start);
  osc.stop(start + duration + 0.05);
  overtone.stop(start + duration + 0.05);
}

export function playChime(kind: "in" | "out" | "notice") {
  try {
    const ac = audio();
    if (!ac) return;
    const t = ac.currentTime + 0.01;
    if (kind === "in") {
      tone(ac, 659.25, t, 0.6, 0.16); // E5
      tone(ac, 987.77, t + 0.13, 0.9, 0.14); // B5
    } else if (kind === "out") {
      tone(ac, 880.0, t, 0.6, 0.15); // A5
      tone(ac, 659.25, t + 0.15, 0.9, 0.13); // E5
    } else {
      tone(ac, 523.25, t, 0.45, 0.1); // C5
    }
  } catch {
    /* audio is a nicety; never break sign-in */
  }
}
