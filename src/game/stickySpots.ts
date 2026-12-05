// Sticky spots: a kind of question a kid keeps missing (3 misses in 14 days, not yet followed by 3
// right), and "needs a hand" moments (3 misses in a row, a big drop, or many hints in one go).
// Worked out on the kid's device; only small numbers and seeds go to the wing, never text.

/** Misses in this many days count toward a sticky spot. */
export const STICKY_DAYS = 14;
/** Misses that make a sticky spot, and right answers after the last miss that clear it. */
export const STICKY_MISSES = 3;
export const STICKY_CLEAR = 3;
/** Questions kept per spot for the teacher to see, and spots kept per kid. */
export const SAMPLES = 3;
export const MAX_SPOTS = 200;
/** "Needs a hand": misses in a row on one skill, a SmartScore fall in one go, or hints in one go. */
export const HAND_MISSES = 3;
export const HAND_DROP = 15;
export const HAND_HINTS = 3;
/** The teacher sees a "needs a hand" flag this long. */
export const HAND_MINUTES = 15;

export interface Sample {
  seed: number;
  lv: 0 | 1 | 2;
  story: boolean;
  gv: number;
  /** What the kid answered: pad text (digits . / - and spaces) or "#i" for choice i. */
  given: string;
}

export interface StickyRec {
  /** Times of recent misses (ms), newest last, at most 6. */
  miss: number[];
  /** Right answers since the last miss. */
  ok: number;
  samples: Sample[];
  unsent?: boolean;
}

export type StickyMap = Record<string, StickyRec>;
export const spotKey = (skill: string, kind: string): string => `${skill}|${kind}`;

const DAY = 864e5;

/** A pad answer or a choice made safe to send: only digits and . / - and spaces, or "#i". */
export function cleanGiven(given: string, options?: readonly string[]): string {
  if (options) {
    const i = options.indexOf(given);
    return i >= 0 && i < 10 ? `#${i}` : '';
  }
  return given.replace(/[^0-9./ \-]/g, '').slice(0, 16);
}

/** Notes one answer on a kind of question. Returns true when it just became a sticky spot. */
export function noteSticky(map: StickyMap, skill: string, kind: string, right: boolean, sample: Sample | null, now: number): boolean {
  const key = spotKey(skill, kind);
  let rec = map[key];
  if (!rec) {
    if (right) return false;
    if (Object.keys(map).length >= MAX_SPOTS) prune(map, now);
    if (Object.keys(map).length >= MAX_SPOTS) return false;
    rec = map[key] = { miss: [], ok: 0, samples: [] };
  }
  const was = isSticky(rec, now);
  if (right) {
    rec.ok++;
    if (was && !isSticky(rec, now)) rec.unsent = true;
    return false;
  }
  rec.ok = 0;
  rec.miss = [...rec.miss, now].slice(-6);
  if (sample) rec.samples = [...rec.samples, sample].slice(-SAMPLES);
  const is = isSticky(rec, now);
  if (is) rec.unsent = true;
  return is && !was;
}

export const recentMisses = (rec: StickyRec, now: number): number => rec.miss.filter((t) => now - t <= STICKY_DAYS * DAY).length;
export const isSticky = (rec: StickyRec, now: number): boolean => recentMisses(rec, now) >= STICKY_MISSES && rec.ok < STICKY_CLEAR;

/** Drops spots with no miss in the last 14 days (and not waiting to tell the wing they cleared). */
export function prune(map: StickyMap, now: number): void {
  for (const [k, rec] of Object.entries(map)) if (!rec.unsent && recentMisses(rec, now) === 0) delete map[k];
}

/** What goes to the wing for each changed spot. */
export function stickyRows(map: StickyMap, now: number): Array<{ skill: string; kind: string; misses: number; cleared: boolean; samples: Sample[] }> {
  return Object.entries(map)
    .filter(([, r]) => r.unsent)
    .slice(0, 20)
    .map(([k, r]) => {
      const [skill, kind] = k.split('|');
      return { skill, kind, misses: recentMisses(r, now), cleared: !isSticky(r, now), samples: r.samples };
    });
}

/** One practice session's run on a skill, for "needs a hand". */
export interface HandRun {
  missRow: number;
  startScore: number | null;
  hints: number;
}

export type HandWhy = 'misses' | 'drop' | 'hints';

/** Why this kid could use a hand right now on this skill, or null. */
export function needsHand(run: HandRun, score: number | null): HandWhy | null {
  if (run.missRow >= HAND_MISSES) return 'misses';
  if (run.startScore !== null && score !== null && run.startScore - score >= HAND_DROP) return 'drop';
  if (run.hints >= HAND_HINTS) return 'hints';
  return null;
}

/** Plain words for the teacher. */
export const handText: Record<HandWhy, string> = {
  misses: '3 misses in a row',
  drop: 'SmartScore dropped',
  hints: 'using lots of hints',
};

/** Groups the class's sticky spots by skill and kind, most kids first. */
export function rankSpots<T extends { rider_id: string; skill: string; kind: string }>(rows: T[]): Array<{ skill: string; kind: string; rows: T[] }> {
  const by = new Map<string, { skill: string; kind: string; rows: T[] }>();
  for (const r of rows) {
    const k = spotKey(r.skill, r.kind);
    const g = by.get(k) ?? { skill: r.skill, kind: r.kind, rows: [] };
    g.rows.push(r);
    by.set(k, g);
  }
  return [...by.values()].sort((a, b) => b.rows.length - a.rows.length || a.skill.localeCompare(b.skill));
}

/** What the kid answered, in words a teacher reads: a choice's own text, or the typed answer. */
export function givenText(given: string, options?: readonly string[]): string {
  const m = /^#(\d)$/.exec(given);
  if (m) return options?.[Number(m[1])] ?? '';
  return given;
}
