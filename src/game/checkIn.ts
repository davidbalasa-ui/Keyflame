// Check-in: four short staircases, one per area of math, that find where a kid is ready to work.
// It never moves a SmartScore. Kids only ever see "Start here" and a few skills; the teacher sees
// "around Grade 3" per area and the next 3 skills, and can make them a goal in one tap.
// Only the four step numbers and up to 3 skill ids leave the device, under the rider's badge.

import { SKILLS } from './mathSkills/catalog';
import type { GradeId, MathSkill, Rand, Strand } from './mathSkills/types';
import { LADDER, START_CHIPS, TOP, clampStep, gradeAt, levelAt, placementAnswer, placementResult, type Placement } from './mathClimb';
import { MASTERED, type SkillRecord } from './smartScore';

export type AreaId = 'num' | 'frac' | 'shape' | 'alg';

export const AREAS: Array<{ id: AreaId; title: string; icon: string; strands: Strand[] }> = [
  { id: 'num', title: 'Numbers and operations', icon: '🔢', strands: ['Add and subtract', 'Multiply and divide', 'Place value', 'Integers', 'Exponents and roots', 'Patterns'] },
  { id: 'frac', title: 'Fractions and decimals', icon: '🍕', strands: ['Fractions', 'Decimals', 'Ratios and percents'] },
  { id: 'shape', title: 'Shapes and measuring', icon: '📐', strands: ['Geometry', 'Measurement', 'Time and money'] },
  { id: 'alg', title: 'Algebra and data', icon: '📊', strands: ['Expressions', 'Equations', 'Functions', 'Data', 'Probability'] },
];

/** Questions per area. Few on purpose: each area starts where the one before it landed. */
export const PER_AREA = 3;
/** Questions in the whole check-in. */
export const CHECK_IN_SIZE = PER_AREA * AREAS.length;
/** A new check-in is offered this many days after the last one. */
export const CHECK_AGAIN_DAYS = 30;

export const areaOf = (s: MathSkill): AreaId | null => AREAS.find((a) => a.strands.includes(s.strand))?.id ?? null;
export const areaSkills = (area: AreaId, grade: GradeId): MathSkill[] => SKILLS.filter((s) => s.grade === grade && areaOf(s) === area);

/** The grade a step asks from in this area: its own, or the nearest lower one with a skill there (higher only if none), so a young kid is never asked grade 6 algebra. */
export function areaGrade(area: AreaId, x: number): GradeId {
  const i = LADDER.indexOf(gradeAt(x));
  for (let j = i; j >= 0; j--) if (areaSkills(area, LADDER[j]).length) return LADDER[j];
  for (let j = i + 1; j < LADDER.length; j++) if (areaSkills(area, LADDER[j]).length) return LADDER[j];
  return gradeAt(x);
}

export interface CheckIn {
  /** Which area is being asked (0 to 3); 4 when done. */
  at: number;
  pls: Placement[];
  started: string;
}

export function startCheckIn(chip: string, day: string): CheckIn {
  const c = START_CHIPS.find((s) => s.id === chip) ?? START_CHIPS[2];
  const one = (): Placement => ({ x: c.x, step: c.id === '?' ? 4 : 3, lastDir: 0, flipped: false, n: 0, after: [], asked: [] });
  return { at: 0, pls: AREAS.map(one), started: day };
}

export const checkInDone = (ci: CheckIn): boolean => ci.at >= AREAS.length;
export const answeredSoFar = (ci: CheckIn): number => ci.pls.reduce((a, p) => a + p.n, 0);

/** The next question: a skill from this area at the current step, not asked yet in this area. */
export function checkInPick(ci: CheckIn, rand: Rand): { skill: MathSkill; level: 0 | 1 | 2; area: AreaId } {
  const area = AREAS[Math.min(ci.at, AREAS.length - 1)].id;
  const pl = ci.pls[Math.min(ci.at, AREAS.length - 1)];
  const list = areaSkills(area, areaGrade(area, pl.x));
  const fresh = list.filter((s) => !pl.asked.includes(s.id));
  const from = fresh.length ? fresh : list;
  const skill = from[Math.min(from.length - 1, Math.floor(rand() * from.length))];
  pl.asked.push(skill.id);
  return { skill, level: levelAt(pl.x), area };
}

export function checkInAnswer(ci: CheckIn, right: boolean): void {
  const pl = ci.pls[ci.at];
  if (!pl) return;
  placementAnswer(pl, right);
  if (pl.n < PER_AREA) return;
  ci.at++;
  const next = ci.pls[ci.at];
  // What this area showed is the best first guess for the next one.
  if (next && !next.n) next.x = clampStep(placementResult(pl) + 1);
}

/** Where each area landed, as a ladder step (not the "one lower" start Just Play uses). */
export function checkInResult(ci: CheckIn): Record<AreaId, number> {
  const out = {} as Record<AreaId, number>;
  AREAS.forEach((a, i) => (out[a.id] = clampStep(placementResult(ci.pls[i]) + 1)));
  return out;
}

/** "around Grade 3", for teachers only. */
export const bandLabel = (x: number): string => {
  const g = gradeAt(x);
  return g === 'alg1' ? 'Algebra 1' : g === 'geo' ? 'Geometry' : `Grade ${g}`;
};

/** Short form for the teacher grid. */
export const bandShort = (x: number): string => {
  const g = gradeAt(x);
  return g === 'alg1' ? 'Alg' : g === 'geo' ? 'Geo' : `Gr ${g}`;
};

/** Whole grades grown from one check-in to the next in an area (only a full grade counts). */
export const gradesGrown = (before: number, after: number): number => Math.max(0, Math.floor(after / 3) - Math.floor(before / 3));

const mastered = (r: SkillRecord | undefined): boolean => !!r && (!!r.mastered || r.best >= MASTERED);

/**
 * Up to 3 skills to work on next: from the area that landed lowest first, the first skill in its
 * landing grade not mastered yet (then the next area, and so on).
 */
export function nextSkills(result: Record<AreaId, number>, recs: Record<string, SkillRecord>, n = 3): string[] {
  const order = [...AREAS].sort((a, b) => result[a.id] - result[b.id]);
  const pools = order.map((a) => areaSkills(a.id, areaGrade(a.id, result[a.id])).filter((s) => !mastered(recs[s.id])));
  const out: string[] = [];
  for (let round = 0; out.length < n && round < 6; round++) {
    for (const pool of pools) if (pool[round] && out.length < n) out.push(pool[round].id);
  }
  return out;
}

/** True when a check-in should be offered: never done, or the last was 30+ days ago. */
export function checkInDue(lastDay: string | undefined, today: string): boolean {
  if (!lastDay) return true;
  const days = (Date.parse(today) - Date.parse(lastDay)) / 864e5;
  return !(days < CHECK_AGAIN_DAYS);
}

export const STEP_MAX = TOP;
