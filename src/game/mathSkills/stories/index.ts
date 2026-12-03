// Every math skill has a dragon story: the same skill as a small problem from the kid's own
// dragon world, told with their dragon's name and set in its tribe's home (David, 2026-12-03).
// Practice mixes stories in with plain problems.

import type { TribeId } from '../../dragons';
import type { Problem, Rand } from '../types';
import { STORIES2 } from './grade2';
import { STORIES3 } from './grade3';
import { STORIES4 } from './grade4';
import { STORIES5 } from './grade5';
import { STORIES6 } from './grade6';
import { STORIES7, STORIES8 } from './grade7';
import { STORIES_UPPER } from './upper';
import { storyCtx, type Story } from './world';

export const STORIES: Record<string, Story> = { ...STORIES2, ...STORIES3, ...STORIES4, ...STORIES5, ...STORIES6, ...STORIES7, ...STORIES8, ...STORIES_UPPER };

/** How often practice asks a skill as a story instead of bare numbers. */
export const STORY_SHARE = 0.4;

export function storyFor(skillId: string, r: Rand, lv: 0 | 1 | 2, dragon: { name: string; tribe: TribeId } | null): Problem | null {
  const s = STORIES[skillId];
  return s ? s(r, lv, storyCtx(dragon?.name ?? null, dragon?.tribe ?? null)) : null;
}
