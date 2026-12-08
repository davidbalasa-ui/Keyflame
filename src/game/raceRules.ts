// Race scoring: how keystrokes and tribe perks move your dragon.
// A dragon's position is (correct keys + bonus) / text length.

import type { KeystrokeResult } from '../engine/typing';
import type { TribeId } from './dragons';

export interface PerkTuning {
  /** Correct keys in a row that fill the flame meter. */
  dashStreak: number;
  /** Characters of distance a flame dash adds. */
  dashBonus: number;
  /** Characters of distance a typo costs. */
  typoCost: number;
  /** Bonus for finishing a word of 6+ letters. */
  longWordBonus: number;
  /** Bonus for finishing a word with no mistakes. */
  cleanWordBonus: number;
  /** Extra distance per correct key in the last fifth of the race. */
  sprintBonus: number;
  /** Share of the flame meter kept after a typo. */
  meterKeptOnTypo: number;
}

export function perkTuning(tribe: TribeId | null): PerkTuning {
  return {
    dashStreak: tribe === 'emberback' ? 16 : 20,
    dashBonus: tribe === 'stormcrest' ? 9 : 6,
    typoCost: tribe === 'tidefin' ? 0.4 : 1,
    longWordBonus: tribe === 'mossclaw' ? 1 : 0,
    cleanWordBonus: tribe === 'frostspine' ? 0.5 : 0,
    sprintBonus: tribe === 'duneskimmer' ? 0.25 : 0,
    meterKeptOnTypo: tribe === 'shadeglide' ? 0.5 : 0,
  };
}

export interface RaceState {
  bonus: number;
  meter: number;
  wordLen: number;
  wordClean: boolean;
}

export function newRaceState(): RaceState {
  return { bonus: 0, meter: 0, wordLen: 0, wordClean: true };
}

/** Applies one keystroke. Returns true when it triggered a flame dash. */
export function applyRaceKey(st: RaceState, r: KeystrokeResult, tune: PerkTuning, progress: number): boolean {
  if (!r.correct) {
    st.bonus -= tune.typoCost;
    st.meter = Math.floor(st.meter * tune.meterKeptOnTypo);
    st.wordClean = false;
    return false;
  }
  if (progress >= 0.8) st.bonus += tune.sprintBonus;
  if (r.expected === ' ') {
    if (st.wordLen >= 6) st.bonus += tune.longWordBonus;
    if (st.wordClean && st.wordLen > 0) st.bonus += tune.cleanWordBonus;
    st.wordLen = 0;
    st.wordClean = true;
  } else st.wordLen++;
  st.meter++;
  if (st.meter >= tune.dashStreak) {
    st.meter = 0;
    st.bonus += tune.dashBonus;
    return true;
  }
  return false;
}

/** Milliseconds a racer at `wpm` needs to cover `length` characters. */
export function finishTime(wpm: number, length: number): number {
  return length / ((Math.max(wpm, 0.1) * 5) / 60000);
}

/**
 * How long one wingbeat takes at this typing speed, in a few fixed steps. Wings beat
 * faster the faster you type. Each new value restyles every shape of the dragon, so it
 * only changes when the speed crosses a step, not on every frame.
 */
export function flapFor(wpm: number): string {
  const steps = [0.75, 0.63, 0.52, 0.43, 0.36];
  const i = Math.max(0, Math.min(steps.length - 1, Math.floor(Math.max(0, wpm) / 9)));
  return `${steps[i]}s`;
}

// ---- Places and overtakes ----

/** How far ahead (share of the course) a racer must get before the place flips, so two dragons flying level don't flicker. */
export const PASS_MARGIN = 0.006;
/** Passes from here to the line count as "the last stretch". */
export const LAST_STRETCH = 0.75;

export interface PlaceTracker {
  /** For each other racer: is it ahead of me right now? Null until the first look. */
  ahead: Array<boolean | null>;
  place: number;
  /** Times I passed another dragon. */
  passes: number;
  /** Passes made in the last stretch of the course. */
  latePasses: number;
  /** Times another dragon passed me. */
  passedBy: number;
}

export function newPlaceTracker(others: number): PlaceTracker {
  return { ahead: Array.from({ length: others }, () => null), place: 1, passes: 0, latePasses: 0, passedBy: 0 };
}

export interface PlaceChange {
  place: number;
  /** Racers I passed on this step (by index). */
  passed: number[];
  /** Racers that passed me on this step. */
  passedBy: number[];
}

/**
 * One look at the race: my progress against everyone else's (all 0 to 1). The first look only
 * notes who is where, so the standing start never counts as being passed. A racer already over
 * the line stays ahead for good.
 */
export function stepPlaces(tr: PlaceTracker, me: number, others: number[]): PlaceChange {
  const passed: number[] = [];
  const passedBy: number[] = [];
  others.forEach((o, i) => {
    const was = tr.ahead[i];
    if (was === null) {
      tr.ahead[i] = o > me;
      return;
    }
    if (was) {
      if (o < 1 && me - o > PASS_MARGIN) {
        tr.ahead[i] = false;
        passed.push(i);
      }
    } else if (o - me > PASS_MARGIN || (o >= 1 && me < 1)) {
      tr.ahead[i] = true;
      passedBy.push(i);
    }
  });
  tr.passes += passed.length;
  if (me >= LAST_STRETCH) tr.latePasses += passed.length;
  tr.passedBy += passedBy.length;
  tr.place = 1 + tr.ahead.filter((a) => a).length;
  return { place: tr.place, passed, passedBy };
}

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
export const ordinal = (place: number): string => ORDINALS[place - 1] ?? `${place}th`;
