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

/** A flip must hold this long before it counts, so one key (a jump of a few percent on a short course) can't flip a place and the next moment flip it back. */
export const PASS_HOLD_MS = 350;
/** Places are called once the race is this old AND someone is this far along: before that the standing start decides them, not the flying. */
export const PLACES_FROM_MS = 3000;
export const PLACES_FROM_PROGRESS = 0.08;
export const placesOpen = (raceMs: number, me: number, others: number[]): boolean => raceMs >= PLACES_FROM_MS && Math.max(me, ...others) >= PLACES_FROM_PROGRESS;

export interface PlaceTracker {
  /** For each other racer: is it ahead of me right now? Null until the first look. */
  ahead: Array<boolean | null>;
  /** For each other racer: when a flip that hasn't counted yet began (only when looks are timed). */
  flipSince: Array<number | null>;
  place: number;
  /** Times I passed another dragon. */
  passes: number;
  /** Passes made in the last stretch of the course. */
  latePasses: number;
  /** Times another dragon passed me. */
  passedBy: number;
}

export function newPlaceTracker(others: number): PlaceTracker {
  return { ahead: Array.from({ length: others }, () => null), flipSince: Array.from({ length: others }, () => null), place: 1, passes: 0, latePasses: 0, passedBy: 0 };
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
 * the line stays ahead for good. With `now` (ms), a flip counts only after it has held for
 * PASS_HOLD_MS; a racer crossing the line counts at once.
 */
export function stepPlaces(tr: PlaceTracker, me: number, others: number[], now?: number): PlaceChange {
  const passed: number[] = [];
  const passedBy: number[] = [];
  /** True once a flip seen on this look has held long enough to count. */
  const held = (i: number, flip: boolean): boolean => {
    if (!flip) {
      tr.flipSince[i] = null;
      return false;
    }
    if (now === undefined) return true;
    const since = (tr.flipSince[i] ??= now);
    if (now - since < PASS_HOLD_MS) return false;
    tr.flipSince[i] = null;
    return true;
  };
  others.forEach((o, i) => {
    const was = tr.ahead[i];
    if (was === null) {
      tr.ahead[i] = o > me;
      return;
    }
    if (was) {
      if (held(i, o < 1 && me - o > PASS_MARGIN)) {
        tr.ahead[i] = false;
        passed.push(i);
      }
    } else if (o >= 1 && me < 1) {
      tr.flipSince[i] = null;
      tr.ahead[i] = true;
      passedBy.push(i);
    } else if (held(i, o - me > PASS_MARGIN)) {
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

// ---- The rival's surge ----

/** The rival's mid-race surge: between these shares of its own flight it pulls ahead, then eases back. */
export const SURGE_FROM = 0.45;
export const SURGE_TO = 0.7;
/** The most the surge ever moves the rival, as a share of the course. */
export const SURGE_SIZE = 0.025;

/**
 * Extra distance (share of the course) the rival shows at `base` progress. It is a single
 * smooth bump that is zero before SURGE_FROM and zero again from SURGE_TO on, so the rival
 * crosses the line at exactly the time its speed says. It is drama, never an advantage.
 */
export function surgeAt(base: number): number {
  if (base <= SURGE_FROM || base >= SURGE_TO) return 0;
  const u = (base - SURGE_FROM) / (SURGE_TO - SURGE_FROM);
  return SURGE_SIZE * Math.sin(Math.PI * u) ** 2;
}

/** Where the rival is drawn `ms` into the race, surge included. */
export function rivalProgress(wpm: number, ms: number, length: number): number {
  const base = Math.min(1, ms / finishTime(wpm, length));
  return Math.min(1, base + surgeAt(base));
}

// ---- A close finish ----

/** A finish this close (share of my race time) is a photo finish. */
export const PHOTO_FINISH = 0.03;

export interface CloseFinish {
  name: string;
  /** True when I crossed the line first. */
  won: boolean;
  /** The gap in words, such as "by a wingtip". */
  words: string;
}

/** The nearest other racer at the line, when the gap is small enough to call it a photo finish. */
export function closeFinish(myMs: number, others: Array<{ name: string; ms: number }>): CloseFinish | null {
  let best: CloseFinish | null = null;
  let bestGap = PHOTO_FINISH;
  for (const o of others) {
    const gap = Math.abs(o.ms - myMs) / Math.max(1, myMs);
    if (gap > bestGap) continue;
    bestGap = gap;
    best = { name: o.name, won: myMs <= o.ms, words: gap < 0.008 ? 'by a whisker' : gap < 0.018 ? 'by a wingtip' : 'by a tail' };
  }
  return best;
}

// ---- The one line on the results ----

export interface RaceStory {
  /** Dragons passed in the last stretch, and over the whole race. */
  latePasses: number;
  passes: number;
  /** Longest run of right keys. */
  bestStreak: number;
  /** Flame dashes lit by clean typing. */
  dashes: number;
  /** True when bonus distance carried the rider over the line with letters left. */
  early: boolean;
}

const many = (n: number, one: string, more = `${one}s`): string => `${n} ${n === 1 ? one : more}`;

/**
 * One short, true line about what the rider DID in this race (see praise.ts: name the
 * doing, never the kid). Always the most exciting true thing, never a lecture.
 */
export function raceLine(s: RaceStory): string {
  if (s.latePasses >= 1) return `You passed ${many(s.latePasses, 'dragon')} in the last stretch.`;
  if (s.bestStreak >= 25) return `Clean for ${s.bestStreak} keys in a row.`;
  if (s.dashes >= 1 && s.early) return `${many(s.dashes, 'flame dash', 'flame dashes')} flew you over the line early.`;
  if (s.passes >= 1) return `You passed ${many(s.passes, 'dragon')} on the way.`;
  if (s.dashes >= 1) return `Clean typing lit ${many(s.dashes, 'flame dash', 'flame dashes')}.`;
  if (s.bestStreak >= 10) return `Clean for ${s.bestStreak} keys in a row.`;
  return 'You flew the whole course. That is how speed grows.';
}
