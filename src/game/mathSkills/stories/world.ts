// The world a math story happens in: it changes with the tribe of the dragon the kid is growing,
// so a Tidefin's stories happen on the reef and a Frostspine's on the ice.

import type { TribeId } from '../../dragons';
import type { Problem, Rand } from '../types';

export interface World {
  /** Where the dragon lives. */
  home: string;
  /** Treasure it collects (plural). */
  gems: string;
  /** What it fires at meteors (plural). */
  shots: string;
  /** Small things it shares and spends (plural). */
  embers: string;
  /** What it builds a nest from (plural). */
  logs: string;
  /** A food it shares, cut into equal parts. */
  pie: string;
  /** Something it gathers by weight or volume. */
  water: string;
  /** Friendly creatures in its home (plural). */
  friends: string;
}

export const WORLDS: Record<TribeId, World> = {
  emberback: { home: 'the Volcano Ridges', gems: 'fire opals', shots: 'fire blasts', embers: 'embers', logs: 'charred logs', pie: 'pepper pie', water: 'lava tea', friends: 'salamanders' },
  tidefin: { home: 'the Reef Coasts', gems: 'pearls', shots: 'water jets', embers: 'shells', logs: 'driftwood logs', pie: 'kelp pie', water: 'sea water', friends: 'crabs' },
  stormcrest: { home: 'the Cliff Peaks', gems: 'thunder crystals', shots: 'lightning bolts', embers: 'sparks', logs: 'pine logs', pie: 'pine nut pie', water: 'rain water', friends: 'mountain goats' },
  mossclaw: { home: 'the Deep Forest', gems: 'emeralds', shots: 'seed bursts', embers: 'acorns', logs: 'mossy logs', pie: 'berry pie', water: 'spring water', friends: 'squirrels' },
  frostspine: { home: 'the Ice Fields', gems: 'ice crystals', shots: 'ice shards', embers: 'snowballs', logs: 'frozen logs', pie: 'snowberry pie', water: 'melt water', friends: 'snow foxes' },
  duneskimmer: { home: 'the Golden Desert', gems: 'sun stones', shots: 'sand blasts', embers: 'dates', logs: 'palm logs', pie: 'date pie', water: 'oasis water', friends: 'desert hares' },
  shadeglide: { home: 'the Night Caves', gems: 'moonstones', shots: 'shadow orbs', embers: 'glow beetles', logs: 'cave-root logs', pie: 'mushroom pie', water: 'cave water', friends: 'bats' },
};

/** What a story needs: the dragon's name (or "your dragon") and its world. */
export interface StoryCtx {
  name: string;
  /** The name at the start of a sentence. */
  Name: string;
  w: World;
}

export function storyCtx(name: string | null, tribe: TribeId | null): StoryCtx {
  const n = name?.trim() || 'your dragon';
  return { name: n, Name: n.charAt(0).toUpperCase() + n.slice(1), w: WORLDS[tribe ?? 'emberback'] ?? WORLDS.emberback };
}

export type Story = (r: Rand, lv: 0 | 1 | 2, c: StoryCtx) => Problem;
