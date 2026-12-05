// See an example: a worked example before practice. Research for ages 7 to 10 says show one
// worked example first, then fade it (the first step given), then practise. Never scored.

import type { GradeId } from './mathSkills/types';

/** Grades where a skill's first visit opens with a worked example. */
export const EXAMPLE_FIRST: readonly GradeId[] = ['2', '3', '4', '5'];

/** Misses in a row on one skill before the steps card also offers another example. */
export const EXAMPLE_AFTER_MISSES = 2;

/** True when a skill should open with an example: an early grade and never answered before. */
export const exampleFirst = (grade: GradeId, answered: number): boolean => answered === 0 && EXAMPLE_FIRST.includes(grade);

/** How many steps to show after `taps` taps on "Next step": the first one shows straight away. */
export const stepsShown = (total: number, taps: number): number => Math.max(0, Math.min(total, 1 + taps));
