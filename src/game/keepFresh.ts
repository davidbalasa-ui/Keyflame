// Keep it fresh: a mastered skill comes back for a quick check after a few days, then after longer
// and longer gaps (3, 7, 14, 30, 60 days). Spacing beats cramming for remembering (Cepeda et al.
// 2006), and mixing a few skills in one round helps kids pick the right method (Rohrer & Taylor 2007).
// A check never takes a star away: a shaky one just comes back sooner.

import { MASTERED, type SkillRecord } from './smartScore';

export const FRESH_GAPS = [3, 7, 14, 30, 60];
/** Questions in one Keep it fresh round, and how many skills it mixes at most. */
export const FRESH_ROUND = 6;
export const FRESH_SKILLS = 3;

const days = (a: string, b: string): number => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

export const isMastered = (r: SkillRecord | undefined): boolean => !!r && (!!r.mastered || r.best >= MASTERED);

/** How many days late a mastered skill's check is (0 = due today), or -1 when it isn't due. */
export function overdue(r: SkillRecord, day: string): number {
  if (!isMastered(r)) return -1;
  const from = [r.last, r.fresh?.day, r.mastered].filter((d): d is string => !!d).sort().at(-1);
  if (!from) return -1;
  const gap = FRESH_GAPS[Math.min(r.fresh?.n ?? 0, FRESH_GAPS.length - 1)];
  const late = days(from, day) - gap;
  return late >= 0 ? late : -1;
}

/** Mastered skills due for a check, most overdue first. */
export function dueSkills(skills: Record<string, SkillRecord>, day: string): string[] {
  return Object.entries(skills)
    .map(([id, r]) => ({ id, late: overdue(r, day) }))
    .filter((x) => x.late >= 0)
    .sort((a, b) => b.late - a.late || a.id.localeCompare(b.id))
    .map((x) => x.id);
}

/** Records one skill's part of a check: mostly right pushes the next check further out. */
export function noteFresh(r: SkillRecord, right: number, asked: number, day: string): 'stronger' | 'soon' {
  const n = r.fresh?.n ?? 0;
  const ok = asked > 0 && right >= asked - Math.floor(asked / 3);
  r.fresh = { n: ok ? Math.min(n + 1, FRESH_GAPS.length - 1) : Math.max(0, n - 1), day };
  return ok ? 'stronger' : 'soon';
}
