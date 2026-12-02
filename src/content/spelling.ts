// Spelling words live in spellingWords.ts (the Rune Tower's floors and units). This file keeps
// the older names working: each tower unit is a level.

import { SPELL_UNITS, unitById, type SpellUnit } from './spellingWords';

export type SpellLevel = SpellUnit;

export const SPELL_LEVELS: SpellLevel[] = SPELL_UNITS;

export const spellLevel = (id: string): SpellLevel => unitById(id) ?? SPELL_LEVELS[0];
