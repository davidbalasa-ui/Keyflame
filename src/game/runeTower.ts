// The Rune Tower: rules for spelling practice. Pure functions on the save, so they test easily.
//
// Learning model (spaced practice on the shared drill boxes in drill.ts, with two spelling rules):
// - A word only moves up a box when it was due (or new) and spelled right on the first try in a
//   round that tests recall (hear it, or look-hide-spell). So "known" (box 2) means right on two
//   different days, not twice in one sitting.
// - Any miss sends the word back to box 0 and onto My tricky words, where it stays until known.
// Unscramble and Fix the mistake are practice: they pay points but never move a word up.

import { NOT_MISSPELLINGS, SCRAMBLE_REAL, SPELL_UNITS, type SpellUnit } from '../content/spellingWords';
import { SPELL_SENTENCES } from '../content/spellSentences';
import { WORDS } from '../content/words';
import { hasBlockedRoot } from '../content/safety';
import type { ReadingLevel } from '../content/facts';
import { today, type DrillProgress, type OwnedDragon } from '../save/store';
import { BOX_DAYS, KNOWN_BOX, addDays, isDue, levelStats, pickRound, type DrillItem } from './drill';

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
const UNIT_OF = new Map(SPELL_UNITS.flatMap((u) => u.words.map((x) => [x, u] as const)));
/** The tower unit a word belongs to (for its tip), if any. */
export const unitOfWord = (word: string): SpellUnit | undefined => UNIT_OF.get(word);

// Every real word the game knows: the tower, the words in its sentences, the typing word list and
// the reviewed list. A made-up mistake or a dealt row of tiles must never be one of these.
let real: Set<string> | null = null;
function realWords(): Set<string> {
  if (!real) {
    real = new Set([...ALL_WORDS, ...NOT_MISSPELLINGS, ...WORDS]);
    for (const line of Object.values(SPELL_SENTENCES)) for (const t of line.toLowerCase().split(/[^a-z]+/)) if (t.length > 1) real.add(t);
  }
  return real;
}
/** True for a word the game knows is real (not every English word: the reviewed lists cover the rest). */
export const isRealWord = (s: string): boolean => realWords().has(s);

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

// ---------- Smart Go ----------

/** Tower words met before that are due again today (missed ones come first, then the lowest box). */
export function dueWords(st: DrillProgress, day = today()): string[] {
  return Object.keys(st.log)
    .filter((x) => ALL_WORDS.has(x) && isDue(st.log[x], day))
    .sort((a, b) => st.log[a].b - st.log[b].b || st.log[a].d.localeCompare(st.log[b].d));
}

/**
 * What Go plays: the words due today from every unit met so far come first, and the unit the
 * tower suggests fills the rest with new words. So a rider who only ever taps Go still comes back
 * to old words on the right days (Hear it, Fix, Unscramble) and earns their runes.
 */
export function smartGo(st: DrillProgress, from = 1, size = 10, day = today()): { words: string[]; due: number; unit: SpellUnit | null } {
  const due = dueWords(st, day).slice(0, size);
  if (due.length >= size) return { words: due, due: due.length, unit: null };
  const unit = suggestedUnit(st, from);
  return { words: [...new Set([...due, ...unit.words])], due: due.length, unit };
}

/** True when a first-try right answer was real remembering: the word was met before and due today. */
export const wasRemembered = (before: DrillItem | undefined, after: DrillItem | undefined, day = today()): boolean =>
  !!before && before.b >= 1 && isDue(before, day) && !!after && after.b > before.b;

// ---------- Making questions ----------

function shuffle<T>(list: T[], rand: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Mistakes the dragon makes on purpose: the real slips kids make with each pattern. A third
// entry is the shortest word the slip is used on (plent for plant teaches nothing).
const SLIPS: Array<[RegExp, string, number?]> = [
  [/([bcdfgklmnprstz])\1/, '$1'], // dropped double: hoping for hopping
  [/ie/, 'ei'],
  [/ei/, 'ie'],
  [/tion$/, 'sion'],
  [/sion$/, 'tion'],
  [/able$/, 'ible', 6],
  [/ible$/, 'able', 6],
  [/ance$/, 'ence'],
  [/ence$/, 'ance'],
  [/ant$/, 'ent', 6],
  [/ent$/, 'ant', 6],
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
  [/ght/, 't'], // only in ght: ghost and laugh have no believable gh slip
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
  [/([aiou])([^aeiouy])e$/, '$1e$2'], // knew there was an e, put it in the wrong place: kiet
  [/([aeiou])([bdgmnpt])(ing|ed|er|est)$/, '$1$2$2$3'], // doubled when it shouldn't
  [/(.[aeiou][^aeiou])ing$/, '$1eing'], // kept the e: bakeing
  [/(x|sh|ch)es$/, '$1s'], // boxs
  [/^gh/, 'g'],
];
/** The vowel a kid most often writes instead, when a longer word has no pattern slip. */
const NEAR_VOWEL: Record<string, string> = { a: 'e', e: 'a', i: 'e', o: 'u', u: 'o' };

const fine = (word: string, s: string): boolean => s !== word && s.length >= 3 && /^[a-z]+$/.test(s) && !isRealWord(s) && !hasBlockedRoot(s);
const uniq = (list: string[]): string[] => [...new Set(list)];

/**
 * Every wrong spelling the dragon may show for a word: its pattern slips; or, for a word with one
 * vowel and no pattern (ship, frog), the wrong vowel; or, in a longer word, one vowel that sounds
 * much the same (discuver). Never a real word the game knows.
 */
export function misspellings(word: string): string[] {
  const slips = uniq(SLIPS.map(([re, to, min]) => (word.length >= (min ?? 0) && re.test(word) ? word.replace(re, to) : ''))).filter((s) => fine(word, s));
  if (slips.length) return slips;
  const vowels = [...word].filter((ch) => 'aeiou'.includes(ch));
  if (vowels.length === 1 && !'aeiou'.includes(word[word.length - 1])) {
    const at = word.indexOf(vowels[0]);
    const swaps = [...'aeiou'].map((v) => word.slice(0, at) + v + word.slice(at + 1)).filter((s) => fine(word, s));
    if (swaps.length) return swaps;
  }
  // A lone vowel inside a longer word (not in a vowel pair, not the first or last letter).
  const out: string[] = [];
  for (let i = 1; i < word.length - 1 && word.length >= 5; i++) {
    const to = NEAR_VOWEL[word[i]];
    if (to && !'aeiou'.includes(word[i - 1]) && !'aeiou'.includes(word[i + 1])) out.push(word.slice(0, i) + to + word.slice(i + 1));
  }
  return uniq(out).filter((s) => fine(word, s));
}

/** A believable wrong spelling for Fix the mistake, or null when none is safe. */
export function misspell(word: string, rand: () => number = Math.random): string | null {
  const options = misspellings(word);
  return options.length ? options[Math.floor(rand() * options.length)] : null;
}

const sorted = (s: string): string => [...s].sort().join('');
const BY_LETTERS = new Map<string, string[]>();
for (const x of ALL_WORDS) BY_LETTERS.set(sorted(x), [...(BY_LETTERS.get(sorted(x)) ?? []), x]);

/** The tower words these letters spell: the word itself and any other real one (from, form). */
export const anagramsOf = (word: string): string[] => BY_LETTERS.get(sorted(word)) ?? [word];

/** True when the tiles spell the word, or another kid-safe tower word made of the same letters. */
export const unscrambled = (word: string, typed: string): boolean => typed === word || (anagramsOf(word).includes(typed) && !hasBlockedRoot(typed));

/** The word's letters mixed up, never in the right order and never spelling something rude. */
export function scramble(word: string, rand: () => number = Math.random): string[] | null {
  if (word.length < 3 || word.length > SCRAMBLE_MAX || new Set(word).size < 2) return null;
  for (let n = 0; n < 30; n++) {
    const tiles = shuffle(word.split(''), rand);
    const s = tiles.join('');
    // Never dealt already spelling a real word: "form" is not a jumbled "from", nor "god" a jumbled "dog".
    if (s !== word && !isRealWord(s) && !SCRAMBLE_REAL.has(s) && !hasBlockedRoot(s)) return tiles;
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

/**
 * True when `typed` is a slip kids really make on `word`: a double letter missed or added, two
 * neighbours swapped, or one of its believable misspellings. Being one letter apart is not enough:
 * planet is not a misspelled plant.
 */
function isSlipOf(typed: string, word: string): boolean {
  if (typed === word || Math.abs(typed.length - word.length) > 1) return false;
  const single = (s: string): string => s.replace(/(.)\1/g, '$1');
  if (typed.length !== word.length && single(typed) === single(word)) return true;
  let i = 0;
  while (i < typed.length && typed[i] === word[i]) i++;
  if (typed[i] === word[i + 1] && typed[i + 1] === word[i] && typed.slice(i + 2) === word.slice(i + 2)) return true;
  return misspellings(word).includes(typed);
}

/**
 * The tower word a typed word is probably meant to be ("necesary": necessary), so a rider does
 * not practice their own misspelling. Null for real words the game knows and for short words,
 * where one letter apart is usually just another word (bat, cat).
 */
export function didYouMean(raw: string): string | null {
  const word = raw.trim().toLowerCase();
  if (word.length < 5 || isRealWord(word)) return null;
  for (const t of ALL_WORDS) if (t.length >= 5 && isSlipOf(word, t)) return t;
  return null;
}

/** Longest word My tricky words takes (the input box allows no more). */
export const MY_WORD_MAX = 16;

type WordError = 'empty' | 'letters' | 'long' | 'unsafe';

/** Why a word a rider typed can't be practiced, or null when it can. */
function wordError(word: string): WordError | null {
  if (!word) return 'empty';
  if (!/^[a-z]+$/.test(word)) return 'letters';
  if (word.length > MY_WORD_MAX || word.length < 2) return 'long';
  if (hasBlockedRoot(word) && !ALL_WORDS.has(word)) return 'unsafe';
  return null;
}

/** Why a word typed into My tricky words was not added, or null when it was. */
export function addMyWord(st: DrillProgress, raw: string): WordError | 'have' | null {
  const word = raw.trim().toLowerCase();
  const bad = wordError(word);
  if (bad) return bad;
  if ((st.tricky ?? []).includes(word)) return 'have';
  addTricky(st, word);
  return null;
}

export const removeTricky = (st: DrillProgress, word: string): void => {
  st.tricky = (st.tricky ?? []).filter((t) => t !== word);
};

// ---------- My test: the rider's own words for this week's test ----------

/** Most words one test holds. */
export const TEST_MAX = 40;

/** The words in typed or pasted text: "1. cat, 2. dog" is cat and dog. */
export const splitWords = (raw: string): string[] =>
  raw
    .toLowerCase()
    .split(/[\s,;/|]+/)
    .map((w) => w.replace(/^[^a-z]+|[^a-z]+$/g, ''))
    .filter(Boolean);

/** Why a word was not added to My test, or null when it was. */
export function addTestWord(st: DrillProgress, word: string): WordError | 'have' | 'full' | null {
  const bad = wordError(word);
  if (bad) return bad;
  const words = st.test?.words ?? [];
  if (words.includes(word)) return 'have';
  if (words.length >= TEST_MAX) return 'full';
  st.test = { ...st.test, words: [...words, word] };
  return null;
}

export const removeTestWord = (st: DrillProgress, word: string): void => {
  if (st.test) st.test = { ...st.test, words: st.test.words.filter((w) => w !== word) };
};

/** A test word counts as ready once it has been spelled right on the first try and not missed since. */
export const testReady = (st: DrillProgress): number => (st.test?.words ?? []).filter((w) => (st.log[w]?.b ?? 0) >= 1).length;

// ---------- Word lists beyond the tower ----------

export interface SpellList {
  id: string;
  label: string;
  words: string[];
}

/**
 * Extra lists a rider can practice: My tricky words, My test, then the wing's own lists (from the
 * teacher or a grown-up).
 */
export function extraLists(st: DrillProgress, classLists: SpellList[] = []): SpellList[] {
  const tricky = st.tricky ?? [];
  return [...(tricky.length ? [{ id: 'tricky', label: 'My tricky words', words: tricky }] : []), ...(st.test?.words.length ? [{ id: 'test', label: 'My test', words: st.test.words }] : []), ...classLists];
}

// ---------- Runes ----------

export { runeIndex } from './runeIds';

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
