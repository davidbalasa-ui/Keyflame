// SmartScore: a 0 to 100 score per skill, like the one teachers know from IXL. A right answer
// raises it and a wrong answer lowers it. Steps shrink as the score climbs, so 100 means many
// right in a row at the hardest level. 90 and up is the Challenge Zone.

export const MASTERED = 100;
export const CHALLENGE = 90;

/** How much a right answer adds at each score. */
export function gain(score: number): number {
  if (score < 50) return 10;
  if (score < 70) return 7;
  if (score < 80) return 5;
  if (score < 90) return 3;
  return 2;
}

/** How much a wrong answer takes away. Gentle early on, bigger in the Challenge Zone. */
export function loss(score: number): number {
  if (score < 50) return 4;
  if (score < 80) return 6;
  if (score < 90) return 8;
  return 10;
}

export function nextScore(score: number, right: boolean, hinted = false): number {
  const up = hinted ? Math.ceil(gain(score) / 2) : gain(score);
  return Math.max(0, Math.min(MASTERED, right ? score + up : score - loss(score)));
}

/** Problem difficulty for the current score: start, middle, Challenge Zone. */
export const levelFor = (score: number): 0 | 1 | 2 => (score < 50 ? 0 : score < 80 ? 1 : 2);

export interface SkillRecord {
  /** SmartScore now, 0 to 100. */
  s: number;
  /** Best ever, so a dip never takes away a mastered star. */
  best: number;
  /** Questions answered, and right ones. */
  n: number;
  right: number;
  /** Day (YYYY-MM-DD) last practiced. */
  last: string;
  /** Day first mastered. */
  mastered?: string;
  /** Keep it fresh: checks passed in a row (sets the next gap), and the day of the last one. */
  fresh?: { n: number; day: string };
  /** Changed since the rider's wing last heard about it. */
  unsent?: boolean;
  /** Seconds of practice on this skill (active time only). */
  secs?: number;
}

/** Adds active practice time to a skill: at most 30 s per answer, so a kid who walked away isn't counted. */
export function addSkillSecs(rec: SkillRecord, secs: number): void {
  rec.secs = Math.round(((rec.secs ?? 0) + Math.max(0, Math.min(30, secs))) * 10) / 10;
  rec.unsent = true;
}

export const newRecord = (): SkillRecord => ({ s: 0, best: 0, n: 0, right: 0, last: '' });

/** `hinted`: the kid looked at the first step. Never a drop for asking, just a smaller climb. */
export function noteSkillAnswer(rec: SkillRecord, right: boolean, day: string, hinted = false): { before: number; after: number; masteredNow: boolean } {
  const before = rec.s;
  rec.s = nextScore(rec.s, right, hinted);
  rec.best = Math.max(rec.best, rec.s);
  rec.n++;
  if (right) rec.right++;
  rec.last = day;
  const masteredNow = rec.s >= MASTERED && !rec.mastered;
  if (masteredNow) rec.mastered = day;
  rec.unsent = true;
  return { before, after: rec.s, masteredNow };
}
