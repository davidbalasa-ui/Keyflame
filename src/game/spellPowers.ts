// Powers a dragon earns from Spelling. Power points (OwnedDragon.spark) climb the same levels as
// Math Strength (dragonGrowth.ts); each new level unlocks a look. Looks only: no power ever
// changes race speed, dashes or places, so class races stay fair.

import type { TribeId } from './dragons';
import type { OwnedDragon } from '../save/store';
import { growthLevel, pointsFor } from './dragonGrowth';

export type PowerId =
  | 'breath' | 'big-breath' | 'bolt' | 'trail' | 'aura' | 'gold-runes' | 'sparkles' | 'bright-aura'
  | 'giant-breath' | 'twin-bolt' | 'rainbow-runes' | 'big-trail' | 'aura-ring' | 'star-breath';

export interface Power {
  id: PowerId;
  /** The Power level the dragon is on when this opens. */
  level: number;
  /** Power points (spark) that open it. */
  at: number;
  name: string;
  icon: string;
}

/** The bolt each tribe throws, with its colors. */
export const BOLTS: Record<TribeId | 'starglint', { name: string; colors: [string, string] }> = {
  emberback: { name: 'Flame bolt', colors: ['#ff922b', '#ffe066'] },
  tidefin: { name: 'Wave bolt', colors: ['#3bc9db', '#e3fafc'] },
  stormcrest: { name: 'Lightning bolt', colors: ['#ffe066', '#ffffff'] },
  mossclaw: { name: 'Vine bolt', colors: ['#69db7c', '#d8f5a2'] },
  frostspine: { name: 'Frost bolt', colors: ['#74c0fc', '#ffffff'] },
  duneskimmer: { name: 'Sand bolt', colors: ['#ffa94d', '#fff3bf'] },
  shadeglide: { name: 'Shadow bolt', colors: ['#9775fa', '#e5dbff'] },
  starglint: { name: 'Star bolt', colors: ['#fcc2d7', '#ffffff'] },
};

type Row = { id: PowerId; at: number; name: string | ((d: OwnedDragon) => string); icon: string };
// The seven first powers open on a Power level, as they always have (so nothing earned moves).
// The small steps between them fill what used to be 13 and 27 rounds with nothing new: now a
// new look comes every 4 or 5 rounds, all the way up.
const POWER_LIST: Row[] = [
  { id: 'breath', at: pointsFor(1), name: 'Spell breath', icon: '🔥' },
  { id: 'big-breath', at: pointsFor(2), name: 'Big breath', icon: '🔥' },
  { id: 'bolt', at: pointsFor(3), name: (d) => boltOf(d).name, icon: '⚡' },
  { id: 'trail', at: pointsFor(4), name: 'Rune trail in races', icon: '💫' },
  { id: 'aura', at: pointsFor(5), name: 'Aura', icon: '🌟' },
  { id: 'gold-runes', at: 1900, name: 'Gold runes', icon: '🟡' },
  { id: 'sparkles', at: 2350, name: 'Sparkles', icon: '✨' },
  { id: 'bright-aura', at: pointsFor(7), name: 'Bright aura', icon: '🌟' },
  { id: 'giant-breath', at: 3200, name: 'Giant breath', icon: '🔥' },
  { id: 'twin-bolt', at: pointsFor(8), name: 'Twin bolt', icon: '⚡' },
  { id: 'rainbow-runes', at: 4050, name: 'Rainbow runes', icon: '🌈' },
  { id: 'big-trail', at: pointsFor(9), name: 'Big rune trail', icon: '💫' },
  { id: 'aura-ring', at: 5000, name: 'Aura ring', icon: '💍' },
  { id: 'star-breath', at: pointsFor(10), name: 'Star breath', icon: '✨' },
];

/** The most Power points between one new look and the next. */
export const POWER_STEP_MAX = 500;
/** What a usual round of ten pays (six first tries and four second tries), for "in N rounds". */
export const ROUND_PAY = 80;

export const boltOf = (d: Pick<OwnedDragon, 'tribe' | 'skin'>): { name: string; colors: [string, string] } => BOLTS[d.skin === 'starglint' ? 'starglint' : d.tribe];

/** Every power in the order it opens, with this dragon's bolt name. */
export const powerList = (d: OwnedDragon): Power[] => POWER_LIST.map((p) => ({ id: p.id, at: p.at, level: growthLevel(p.at), icon: p.icon, name: typeof p.name === 'function' ? p.name(d) : p.name }));

export const powerLevel = (d: Pick<OwnedDragon, 'spark'> | null | undefined): number => growthLevel(d?.spark ?? 0);

export const hasPower = (d: Pick<OwnedDragon, 'spark'> | null | undefined, id: PowerId): boolean => (d?.spark ?? 0) >= (POWER_LIST.find((p) => p.id === id)?.at ?? Infinity);

/** Powers that open between two point totals: the finish card shows them. */
export const powersGained = (d: OwnedDragon, before: number, after: number): Power[] => powerList(d).filter((p) => p.at > before && p.at <= after);

/** Powers that open between two levels. */
export const powersBetween = (d: OwnedDragon, before: number, after: number): Power[] => powersGained(d, pointsFor(before), pointsFor(after));

/** The next power to earn, or null at the top. */
export const nextPower = (d: OwnedDragon): Power | null => powerList(d).find((p) => p.at > (d.spark ?? 0)) ?? null;

/** Rounds until the next power at `perRound` points a round (never less than 1), or 0 at the top. */
export function roundsToNext(d: OwnedDragon, perRound = ROUND_PAY): number {
  const np = nextPower(d);
  return np ? Math.max(1, Math.ceil((np.at - (d.spark ?? 0)) / Math.max(1, perRound))) : 0;
}

/** Rune trail colors for races (only the look of the trail changes). */
export const RUNE_TRAIL = ['#99e9f2', '#d0bfff', '#ffffff', '#ffe066'];
