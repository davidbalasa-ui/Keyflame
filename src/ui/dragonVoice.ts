// Dragon voices: a short soft chirp when a dragon is petted or hatches. Each tribe has its own
// call shape, and age sets the pitch: hatchlings squeak high, adults rumble low.
//
// Sounds here are made the same way as in sound.ts (a few oscillators, no files) but on their own
// small audio context, because the game's mixer is private to sound.ts. They follow the same
// Sound setting (see voiceFollows).

import type { Stage, TribeId } from '../game/dragons';
import { MAX_VOICE_GAIN } from './sound';

export type Voice = TribeId | 'starglint';

/** One gliding note: starts `at` seconds in, slides from one pitch to another. */
export interface ChirpNote {
  at: number;
  dur: number;
  from: number;
  to: number;
}
export interface Chirp {
  wave: OscillatorType;
  /** Peak loudness, always well under the game's voice limit. */
  gain: number;
  /** Lowpass cutoff in Hz: keeps every call soft. */
  soft: number;
  notes: ChirpNote[];
}

/** The call of each tribe, written for an adult: base pitch, wave, and the note shapes as [start, length, from, to] in multiples of the base. */
const CALLS: Record<Voice, { base: number; wave: OscillatorType; shape: Array<[number, number, number, number]> }> = {
  // Emberback: a warm two-part "chirr-up".
  emberback: { base: 330, wave: 'triangle', shape: [[0, 0.09, 1, 1.25], [0.1, 0.14, 1.2, 1.7]] },
  // Tidefin: a bubbly rising pair.
  tidefin: { base: 392, wave: 'sine', shape: [[0, 0.08, 1, 1.5], [0.11, 0.08, 1.3, 1.9], [0.22, 0.1, 1.6, 2.1]] },
  // Stormcrest: a quick bright trill.
  stormcrest: { base: 440, wave: 'square', shape: [[0, 0.05, 1.5, 1.2], [0.07, 0.05, 1.6, 1.3], [0.14, 0.12, 1.7, 2.2]] },
  // Mossclaw: a low round "brrp".
  mossclaw: { base: 262, wave: 'triangle', shape: [[0, 0.16, 1, 1.35], [0.17, 0.1, 1.35, 1.1]] },
  // Frostspine: a clear glassy ping that falls.
  frostspine: { base: 523, wave: 'sine', shape: [[0, 0.12, 2, 1.5], [0.13, 0.16, 1.5, 1.6]] },
  // Duneskimmer: a dry double click-chirp.
  duneskimmer: { base: 370, wave: 'sawtooth', shape: [[0, 0.05, 1.2, 1.6], [0.09, 0.05, 1.2, 1.6], [0.18, 0.09, 1.4, 1.9]] },
  // Shadeglide: a soft owl-like coo.
  shadeglide: { base: 294, wave: 'sine', shape: [[0, 0.18, 1.1, 1], [0.2, 0.2, 1, 1.3]] },
  // Starglint: a sparkling climb.
  starglint: { base: 494, wave: 'triangle', shape: [[0, 0.06, 1, 1.26], [0.07, 0.06, 1.26, 1.5], [0.14, 0.06, 1.5, 2], [0.21, 0.14, 2, 2.1]] },
};

/** Younger dragons have higher, quicker voices. */
export const AGE_PITCH: Record<Stage, number> = { hatchling: 1.9, young: 1.4, adult: 1 };
const AGE_PACE: Record<Stage, number> = { hatchling: 0.8, young: 0.9, adult: 1.1 };

/** The notes of one chirp. `n` (the tap count) nudges the pitch a little so repeats don't sound stamped. */
export function chirpPlan(voice: Voice, stage: Stage, n = 0): Chirp {
  const call = CALLS[voice];
  const lift = 1 + ((n % 3) - 1) * 0.04;
  const base = call.base * AGE_PITCH[stage] * lift;
  const pace = AGE_PACE[stage];
  // Buzzy waves are quieter so every tribe sounds about as loud.
  const gain = Math.min(MAX_VOICE_GAIN * 0.5, call.wave === 'sine' ? 0.14 : call.wave === 'triangle' ? 0.12 : 0.05);
  return {
    wave: call.wave,
    gain,
    soft: Math.min(5200, base * 4.5),
    notes: call.shape.map(([at, dur, from, to]) => ({ at: +(at * pace).toFixed(3), dur: +(dur * pace).toFixed(3), from: Math.round(base * from), to: Math.round(base * to) })),
  };
}

/** Schedules a chirp into any audio context (an OfflineAudioContext in tests). */
export function renderChirp(c: BaseAudioContext, plan: Chirp, at = c.currentTime + 0.01): void {
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = plan.soft;
  lp.connect(c.destination);
  for (const note of plan.notes) {
    const t = at + note.at;
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = plan.wave;
    osc.frequency.setValueAtTime(note.from, t);
    osc.frequency.exponentialRampToValueAtTime(note.to, t + note.dur);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(plan.gain, t + Math.min(0.015, note.dur * 0.3));
    env.gain.exponentialRampToValueAtTime(0.0001, t + note.dur);
    osc.connect(env).connect(lp);
    osc.start(t);
    osc.stop(t + note.dur + 0.02);
  }
}

let ctx: AudioContext | null = null;
let wired = false;

let setting: () => boolean = () => true;
/** Tells the voice where to read the game's Sound setting (dragonPet.ts wires it to the rider's settings). */
export function voiceFollows(soundSetting: () => boolean): void {
  setting = soundSetting;
}

function soundOn(): boolean {
  try {
    return setting();
  } catch {
    return true;
  }
}

function live(): AudioContext | null {
  if (ctx) return ctx;
  type Ctor = typeof AudioContext;
  const w = globalThis as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor };
  const C = w.AudioContext ?? w.webkitAudioContext;
  if (!C) return null;
  try {
    ctx = new C();
  } catch {
    return null;
  }
  if (!wired && typeof document !== 'undefined') {
    wired = true;
    // Rest while the game is hidden, like the main mixer.
    document.addEventListener('visibilitychange', () => {
      if (ctx && document.hidden) void ctx.suspend().catch(() => {});
    });
  }
  return ctx;
}

/**
 * Wakes the voice from inside a tap, so a chirp a moment later (the hatch) may play: iPads only
 * let sound start from a tap.
 */
export function wakeVoice(): void {
  if (!soundOn()) return;
  const c = live();
  if (c && c.state !== 'running') void c.resume().catch(() => {});
}

/** Plays a dragon's chirp. Silent when sound is off or the browser blocks audio. */
export function chirp(voice: Voice, stage: Stage, n = 0): void {
  if (!soundOn()) return;
  try {
    const c = live();
    if (!c) return;
    if (c.state !== 'running') void c.resume().catch(() => {});
    renderChirp(c, chirpPlan(voice, stage, n));
  } catch {
    // Audio blocked or unsupported; stay silent.
  }
}
