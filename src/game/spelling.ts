// Hear it, spell it: rules for the spelling rounds.

import { SPELL_LEVELS, type SpellLevel } from '../content/spelling';
import { levelStats, type DrillLog } from './drill';

export const spellProgress = (log: DrillLog, level: SpellLevel): { seen: number; known: number } => levelStats(log, level.words);

/** The level to suggest: the first one not yet mostly spelled right. */
export function suggestedSpellLevel(log: DrillLog): SpellLevel {
  return SPELL_LEVELS.find((l) => spellProgress(log, l).seen < 0.8) ?? SPELL_LEVELS[SPELL_LEVELS.length - 1];
}

/** Compares a try with the word, letter by letter, for the "here's how it's spelled" card. */
export function letterMarks(word: string, typed: string): boolean[] {
  return word.split('').map((ch, i) => typed[i] === ch);
}

export const spelledRight = (word: string, typed: string): boolean => typed.trim().toLowerCase() === word;
