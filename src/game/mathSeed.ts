// Seeded math problems: every problem a kid sees is built from a 32-bit seed, so the teacher's
// device can build the very same question again from {skill, level, seed, story} without the
// kid's dragon name (stories are rebuilt for "your dragon"). Nothing but numbers leaves the device.

import { skillById } from './mathSkills/catalog';
import { STORY_SHARE, storyFor } from './mathSkills/stories/index';
import type { Problem, Rand } from './mathSkills/types';
import type { TribeId } from './dragons';

/**
 * Bumped whenever a generator changes what a seed builds. The teacher's view shows "a question
 * like this" instead of rebuilding when a sample was made by another version.
 */
export const GEN_VERSION = 2;

/** mulberry32: a small fast seeded random source with good spread. */
export function mulberry32(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const newSeed = (rand: Rand = Math.random): number => Math.floor(rand() * 4294967296) >>> 0;

export interface SeededProblem {
  problem: Problem;
  seed: number;
  story: boolean;
}

/**
 * Builds a problem from a seed. With `stories`, the first draw decides whether it comes as a
 * story (about 40%); the same seed always makes the same choice and the same numbers.
 */
export function buildProblem(skillId: string, level: 0 | 1 | 2, seed: number, stories: boolean, dragon: { name: string; tribe: TribeId } | null): SeededProblem | null {
  const skill = skillById(skillId);
  if (!skill) return null;
  const r = mulberry32(seed);
  // The first draw is always taken, so a plain problem builds the same with stories on or off.
  const roll = r();
  const asStory = stories && roll < STORY_SHARE;
  const story = asStory ? storyFor(skill.id, r, level, dragon) : null;
  return { problem: story ?? skill.gen(r, level), seed, story: !!story };
}

/** The kind of question within a skill, for sticky spots: the generator's own, or the level. */
export const problemKind = (p: Problem, level: 0 | 1 | 2): string => p.kind ?? `L${level}`;
