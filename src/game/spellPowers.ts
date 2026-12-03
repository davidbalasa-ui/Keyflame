// Powers a dragon earns from Spelling. Power points (OwnedDragon.spark) climb the same levels as
// Math Strength (dragonGrowth.ts); each new level unlocks a look. Looks only: no power ever
// changes race speed, dashes or places, so class races stay fair.

import type { TribeId } from './dragons';
import type { OwnedDragon } from '../save/store';
import { growthLevel } from './dragonGrowth';

export type PowerId = 'breath' | 'big-breath' | 'bolt' | 'trail' | 'aura' | 'bright-aura' | 'star-breath';

export interface Power {
  id: PowerId;
  level: number;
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

const POWER_LIST: Array<Omit<Power, 'name'> & { name: string | ((d: OwnedDragon) => string) }> = [
  { id: 'breath', level: 1, name: 'Spell breath', icon: '🔥' },
  { id: 'big-breath', level: 2, name: 'Big breath', icon: '🔥' },
  { id: 'bolt', level: 3, name: (d) => boltOf(d).name, icon: '⚡' },
  { id: 'trail', level: 4, name: 'Rune trail in races', icon: '💫' },
  { id: 'aura', level: 5, name: 'Aura', icon: '🌟' },
  { id: 'bright-aura', level: 7, name: 'Bright aura', icon: '🌟' },
  { id: 'star-breath', level: 10, name: 'Star breath', icon: '✨' },
];

export const boltOf = (d: Pick<OwnedDragon, 'tribe' | 'skin'>): { name: string; colors: [string, string] } => BOLTS[d.skin === 'starglint' ? 'starglint' : d.tribe];

/** Every power, with this dragon's bolt name. */
export const powerList = (d: OwnedDragon): Power[] => POWER_LIST.map((p) => ({ ...p, name: typeof p.name === 'function' ? p.name(d) : p.name }));

export const powerLevel = (d: Pick<OwnedDragon, 'spark'> | null | undefined): number => growthLevel(d?.spark ?? 0);

export const hasPower = (d: Pick<OwnedDragon, 'spark'> | null | undefined, id: PowerId): boolean => powerLevel(d) >= (POWER_LIST.find((p) => p.id === id)?.level ?? 99);

/** Powers that open between two levels: the finish card shows them. */
export const powersBetween = (d: OwnedDragon, before: number, after: number): Power[] => powerList(d).filter((p) => p.level > before && p.level <= after);

/** The next power to earn, or null at the top. */
export const nextPower = (d: OwnedDragon): Power | null => powerList(d).find((p) => p.level > powerLevel(d)) ?? null;

/** Rune trail colors for races (only the look of the trail changes). */
export const RUNE_TRAIL = ['#99e9f2', '#d0bfff', '#ffffff', '#ffe066'];
