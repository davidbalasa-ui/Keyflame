// The Rune Tower: rules for spelling practice. Pure functions on the save, so they test easily.
//
// Learning model (spaced practice on the shared drill boxes in drill.ts, with two spelling rules):
// - A word only moves up a box when it was due (or new) and spelled right on the first try in a
//   round that tests recall (hear it, or look-hide-spell). So "known" (box 2) means right on two
//   different days, not twice in one sitting.
// - Any miss sends the word back to box 0 and onto My tricky words, where it stays until known.
// Unscramble and Fix the mistake are practice: they pay points but never move a word up.

import { NOT_MISSPELLINGS, SPELL_UNITS, type SpellUnit } from '../content/spellingWords';
import { hasBlockedRoot } from '../content/safety';
import type { ReadingLevel } from '../content/facts';
import { today, type DrillProgress, type OwnedDragon } from '../save/store';
import { BOX_DAYS, KNOWN_BOX, addDays, isDue, levelStats, pickRound } from './drill';

export type RoundKind = 'hear' | 'look' | 'fix' | 'scramble';

export interface TowerQuestion {
  word: string;
  kind: RoundKind;
  /** Fix rounds: the dragon's wrong spelling. */
  wrong?: string;
  /** Unscramble rounds: the letter tiles in their mixed order. */
  tiles?: string[];
}

/** Share of a unit's words known (box 2+) that masters it and carves its rune. */
export const MASTERY = 0.8;
/** Most words kept on My tricky words. */
export const TRICKY_MAX = 40;
/** Longest word offered as an unscramble (longer ones are tiresome to tap out). */
export const SCRAMBLE_MAX = 9;

const ALL_WORDS = new Set(SPELL_UNITS.flatMap((u) => u.words));

export const unitStats = (st: DrillProgress, u: SpellUnit): { seen: number; known: number } => levelStats(st.log, u.words);
export const isMastered = (st: DrillProgress, u: SpellUnit): boolean => unitStats(st, u).known >= MASTERY;

/** Where a new rider starts climbing: floor 1 for younger readers, floor 3 for older ones. */
export const startFloor = (level: ReadingLevel | null | undefined): number => (level === 'older' ? 3 : 1);

/** The unit to suggest: the first not yet mostly practiced, from the start floor up. */
export function suggestedUnit(st: DrillProgress, from = 1): SpellUnit {
  const up = SPELL_UNITS.filter((u) => u.floor >= from);
  return up.find((u) => unitStats(st, u).seen < MASTERY) ?? up.find((u) => !isMastered(st, u)) ?? up[up.length - 1] ?? SPELL_UNITS[0];
}

/** The floor the tower opens on: the one with the suggested unit. */
export const currentFloor = (st: DrillProgress, from = 1): number => suggestedUnit(st, from).floor;

// ---------- Making questions ----------

function shuffle<T>(list: T[], rand: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Mistakes the dragon makes on purpose: the real slips kids make with each pattern.
const SLIPS: Array<[RegExp, string]> = [
  [/([bcdfgklmnprstz])\1/, '$1'], // dropped double: hoping for hopping
  [/ie/, 'ei'],
  [/ei/, 'ie'],
  [/tion$/, 'sion'],
  [/sion$/, 'tion'],
  [/able$/, 'ible'],
  [/ible$/, 'able'],
  [/ance$/, 'ence'],
  [/ence$/, 'ance'],
  [/ant$/, 'ent'],
  [/ent$/, 'ant'],
  [/ous$/, 'us'],
  [/cial$/, 'tial'],
  [/tial$/, 'cial'],
  [/ful$/, 'full'],
  [/less$/, 'les'],
  [/ies$/, 'ys'],
  [/ied$/, 'yed'],
  [/le$/, 'el'],
  [/ck/, 'k'],
  [/ph/, 'f'],
  [/^kn/, 'n'],
  [/^wr/, 'r'],
  [/mb$/, 'm'],
  [/gh/, ''],
  [/qu/, 'kw'],
  [/ai/, 'ay'],
  [/ay$/, 'ai'],
  [/ee/, 'ea'],
  [/ea/, 'ee'],
  [/oa/, 'o'],
  [/oi/, 'oy'],
  [/oy$/, 'oi'],
  [/ou/, 'ow'],
  [/ow/, 'ou'],
  [/([^aeiou])e$/, '$1'], // forgot the magic e
  [/([aeiou])([bdgmnpt])(ing|ed|er|est)$/, '$1$2$2$3'], // doubled when it shouldn't
  [/([^aeiou])(ing|ed)$/, '$1e$2'], // kept the e
];

const fine = (word: string, s: string): boolean => s !== word && s.length >= 2 && /^[a-z]+$/.test(s) && !ALL_WORDS.has(s) && !NOT_MISSPELLINGS.has(s) && !hasBlockedRoot(s);

/** A believable wrong spelling for Fix the mistake, or null when none is safe. */
export function misspell(word: string, rand: () => number = Math.random): string | null {
  const options = SLIPS.map(([re, to]) => (re.test(word) ? word.replace(re, to) : '')).filter((s) => fine(word, s));
  if (options.length) return options[Math.floor(rand() * options.length)];
  // No pattern slip: swap two letters in the middle.
  for (let n = 0; n < 8 && word.length >= 4; n++) {
    const i = 1 + Math.floor(rand() * (word.length - 3));
    const s = word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2);
    if (fine(word, s)) return s;
  }
  return null;
}

/** The word's letters mixed up, never in the right order and never spelling something rude. */
export function scramble(word: string, rand: () => number = Math.random): string[] | null {
  if (word.length < 3 || word.length > SCRAMBLE_MAX || new Set(word).size < 2) return null;
  for (let n = 0; n < 30; n++) {
    const tiles = shuffle(word.split(''), rand);
    const s = tiles.join('');
    // Not another real tower word either: "form" is not a jumbled "from".
    if (s !== word && !ALL_WORDS.has(s) && !NOT_MISSPELLINGS.has(s) && !hasBlockedRoot(s)) return tiles;
  }
  return null;
}

/**
 * A round's questions. New and missed words start as Look, hide, spell; words already met are
 * mostly Hear it (true recall). Each round mixes in an Unscramble and a Fix the mistake when a
 * word fits, so no two rounds feel the same. Without a voice, Hear it becomes Look.
 */
export function planRound(st: DrillProgress, pool: string[], size: number, o: { speak: boolean; rand?: () => number; day?: string }): TowerQuestion[] {
  const rand = o.rand ?? Math.random;
  const words = pickRound(st.log, pool, size, { rand, day: o.day });
  const tricky = new Set(st.tricky ?? []);
  const qs: TowerQuestion[] = words.map((word) => {
    const met = (st.log[word]?.b ?? 0) >= 1;
    return { word, kind: met && !tricky.has(word) && o.speak ? 'hear' : 'look' };
  });
  const tryKind = (kind: 'fix' | 'scramble', ok: (q: TowerQuestion) => boolean): void => {
    if (qs.some((q) => q.kind === kind)) return;
    // Try each fitting word in turn: a short word like "the" has no believable misspelling.
    for (const pick of shuffle(qs.filter((q) => q.kind !== 'fix' && q.kind !== 'scramble' && ok(q)), rand)) {
      if (kind === 'fix') {
        const wrong = misspell(pick.word, rand);
        if (wrong) return void Object.assign(pick, { kind, wrong });
      } else {
        const tiles = scramble(pick.word, rand);
        if (tiles) return void Object.assign(pick, { kind, tiles });
      }
    }
  };
  // Fix only words the rider has spelled right before: seeing a wrong spelling of a brand new
  // word could teach the wrong one. Unscramble suits any word, so it helps beginners too.
  tryKind('scramble', (q) => q.word.length <= SCRAMBLE_MAX);
  tryKind('fix', (q) => (st.log[q.word]?.b ?? 0) >= 1 && !tricky.has(q.word));
  // Longer rounds get a second of each.
  if (size >= 10) {
    const extra = shuffle(qs.filter((q) => q.kind === 'hear' || q.kind === 'look'), rand);
    const s = extra.find((q) => q.word.length <= SCRAMBLE_MAX && (st.log[q.word]?.b ?? 0) >= 1);
    const tiles = s ? scramble(s.word, rand) : null;
    if (s && tiles && qs.filter((q) => q.kind === 'scramble').length < 2) Object.assign(s, { kind: 'scramble', tiles });
  }
  return qs;
}

// ---------- Recording answers ----------

const RECALL: RoundKind[] = ['hear', 'look'];

/**
 * Notes one answer. Right on the first try in a recall round moves a due or new word up a box;
 * a miss in any round but Unscramble drops it to box 0 and adds it to My tricky words.
 */
export function noteSpell(st: DrillProgress, word: string, kind: RoundKind, firstTry: boolean, day = today()): void {
  const prev = st.log[word];
  if (!firstTry) {
    if (kind === 'scramble') return;
    st.log[word] = { b: 0, d: day };
    addTricky(st, word);
    return;
  }
  if (!RECALL.includes(kind)) return;
  if (prev && prev.b > 0 && !isDue(prev, day)) return;
  const b = Math.min(BOX_DAYS.length - 1, (prev?.b ?? 0) + 1);
  st.log[word] = { b, d: addDays(day, BOX_DAYS[b]) };
  if (b >= KNOWN_BOX && st.tricky) st.tricky = st.tricky.filter((t) => t !== word);
}

function addTricky(st: DrillProgress, word: string): void {
  const list = (st.tricky ?? []).filter((t) => t !== word);
  list.unshift(word);
  st.tricky = list.slice(0, TRICKY_MAX);
}

/** Why a word typed into My tricky words was not added, or null when it was. */
export function addMyWord(st: DrillProgress, raw: string): 'empty' | 'letters' | 'long' | 'unsafe' | 'have' | null {
  const word = raw.trim().toLowerCase();
  if (!word) return 'empty';
  if (!/^[a-z]+$/.test(word)) return 'letters';
  if (word.length > 16 || word.length < 2) return 'long';
  if (hasBlockedRoot(word) && !ALL_WORDS.has(word)) return 'unsafe';
  if ((st.tricky ?? []).includes(word)) return 'have';
  addTricky(st, word);
  return null;
}

export const removeTricky = (st: DrillProgress, word: string): void => {
  st.tricky = (st.tricky ?? []).filter((t) => t !== word);
};

// ---------- Word lists beyond the tower ----------

export interface SpellList {
  id: string;
  label: string;
  words: string[];
}

/**
 * Extra lists a rider can practice. Today only My tricky words; phase 4 adds the teacher's own
 * lists here (from the class), so the round screen and planRound need no change.
 */
export function extraLists(st: DrillProgress, classLists: SpellList[] = []): SpellList[] {
  const tricky = st.tricky ?? [];
  return [...(tricky.length ? [{ id: 'tricky', label: 'My tricky words', words: tricky }] : []), ...classLists];
}

// ---------- Runes ----------

/** Each unit's rune number, for its glyph. */
export const runeIndex = (id: string): number => Math.max(0, SPELL_UNITS.findIndex((u) => u.id === id));

/**
 * Carves a rune for every unit newly mastered. The rider keeps the list; the dragon flying now
 * wears the runes as glowing markings. With no dragon yet they wait for the first one.
 */
export function noteRunes(st: DrillProgress, dragon: OwnedDragon | null): string[] {
  const have = new Set(st.runes ?? []);
  const fresh = SPELL_UNITS.filter((u) => !have.has(u.id) && isMastered(st, u)).map((u) => u.id);
  st.runes = [...have, ...fresh];
  if (dragon) {
    const banked = st.runeBank ?? [];
    dragon.runes = [...new Set([...(dragon.runes ?? []), ...banked, ...fresh])];
    st.runeBank = [];
  } else if (fresh.length) {
    st.runeBank = [...(st.runeBank ?? []), ...fresh];
  }
  return fresh;
}
