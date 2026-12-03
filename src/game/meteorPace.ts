// How long a Meteor Defense rock takes to fall, kept apart from the screen so tests can check it.

import type { Problem } from './mathSkills/types';

/** Seconds a meteor takes to fall: longer for wordy problems, pictures, and harder levels' thinking. */
export function fallSeconds(p: Problem, level: 0 | 1 | 2): number {
  const words = p.text.length + (p.big?.length ?? 0);
  // Multi-digit work like 6408 − 3516 takes paper-and-pencil time: 1.5 s per digit past 4.
  const digits = (p.big ?? '').replace(/[^0-9]/g, '').length;
  return Math.round(18 + Math.max(0, words - 30) * 0.12 + Math.max(0, digits - 4) * 1.5 + (p.visual ? 6 : 0) + level * 3);
}
