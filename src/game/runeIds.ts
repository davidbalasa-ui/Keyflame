// The spelling units' ids in Rune Tower order, and nothing else: a dragon's rune art needs only a
// unit's number, so Home, the nest and races can draw runes without loading the word lists.
// tests/runeTower.test.ts keeps this list in step with SPELL_UNITS.

export const RUNE_IDS: readonly string[] = [
  'f1-short', 'f1-digraph', 'f1-blends', 'f1-endings', 'f1-tricky', 'f2-magic-e', 'f2-teams', 'f2-bossy-r',
  'f2-plurals', 'f2-compound', 'f2-tricky', 'f3-double', 'f3-drop-e', 'f3-y-to-i', 'f3-un-re', 'f3-ful-less',
  'f3-oi-ou', 'f3-tricky', 'f4-dis-mis-pre', 'f4-ly-ness-ment', 'f4-silent', 'f4-le', 'f4-tion', 'f4-plural-change',
  'f4-long', 'f5-sion', 'f5-able-ible', 'f5-greek', 'f5-ous', 'f5-qu', 'f5-tricky', 'f6-latin',
  'f6-ance-ence', 'f6-ie-ei', 'f6-stress', 'f6-ant-ent', 'f6-tricky', 'f7-in-im-il-ir', 'f7-cial-tial', 'f7-science',
  'f7-often-missed',
];

/** Each unit's rune number, for its glyph. */
export const runeIndex = (id: string): number => Math.max(0, RUNE_IDS.indexOf(id));
