// Just Play: Math with no setup. A kid taps their grade (nothing else is asked or stored beyond
// this device), answers about 10 warm-up questions that get harder after each right answer and
// easier after each wrong one, then plays an endless mix that keeps climbing through the skills.
//
// Everything is one ladder of steps: each grade has 3 steps (its start, middle and challenge
// problems), from Grade 2 to Algebra 1 and then Geometry. Step x is grade LADDER[x / 3], problem
// level x % 3. Just Play answers also move each skill's own SmartScore, so teachers see them.

import { SKILLS } from './mathSkills/catalog';
import type { GradeId, MathSkill, Problem, Rand } from './mathSkills/types';
import { MASTERED, levelFor, type SkillRecord } from './smartScore';

export const LADDER: GradeId[] = ['2', '3', '4', '5', '6', '7', '8', 'alg1', 'geo'];
/** The highest step: Geometry's challenge problems. */
export const TOP = LADDER.length * 3 - 1;
/** Warm-up length. */
export const PLACEMENT_SIZE = 6;

/** The grade chips a kid taps to start. No birthday, no name: just a starting step. */
export const START_CHIPS: Array<{ id: string; label: string; x: number }> = [
  { id: '1', label: '1', x: 0 },
  { id: '2', label: '2', x: 1 },
  { id: '3', label: '3', x: 4 },
  { id: '4', label: '4', x: 7 },
  { id: '5', label: '5', x: 10 },
  { id: '6', label: '6', x: 13 },
  { id: '7', label: '7', x: 16 },
  { id: '8', label: '8', x: 19 },
  { id: '9', label: '9+', x: 22 },
  // Not sure: start low and take bigger first jumps to find the right spot fast.
  { id: '?', label: '?', x: 4 },
];

export const clampStep = (x: number): number => Math.max(0, Math.min(TOP, x));
export const gradeAt = (x: number): GradeId => LADDER[Math.min(LADDER.length - 1, Math.floor(clampStep(x) / 3))];
export const levelAt = (x: number): 0 | 1 | 2 => (Math.floor(clampStep(x)) % 3) as 0 | 1 | 2;

/** Saved on the device in Profile.math.climb. */
export interface Climb {
  /** Where Just Play is now, a step on the ladder (can be between steps). */
  x: number;
  /** The highest step reached, so a dip never hides how far the kid got. */
  top: number;
  /** The grade chip tapped (see START_CHIPS). */
  start: string;
  /** Day the warm-up finished. */
  placed: string;
  /** The last few skills played, so the mix keeps changing. */
  recent?: string[];
}

const mastered = (r: SkillRecord | undefined): boolean => !!r && (!!r.mastered || r.best >= MASTERED);

const pickOne = <T>(list: T[], rand: Rand): T => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];

/** A weighted pick: skills not tried yet and low scores come up more often. */
function weightedSkill(list: MathSkill[], skills: Record<string, SkillRecord>, rand: Rand): MathSkill {
  const w = list.map((s) => {
    const r = skills[s.id];
    if (!r || !r.n) return 3;
    return 1 + (100 - r.s) / 50;
  });
  let roll = rand() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) {
    roll -= w[i];
    if (roll < 0) return list[i];
  }
  return list[list.length - 1];
}

// ---------- Warm-up (placement) ----------

export interface Placement {
  x: number;
  /** How far the next answer moves x: one grade at first, then smaller after each turn-around. */
  step: number;
  lastDir: -1 | 0 | 1;
  /** True once an answer went the other way from the one before. */
  flipped: boolean;
  n: number;
  /** Steps visited after the first turn-around: their average is where the kid lands. */
  after: number[];
  asked: string[];
  /** Just Play warm-up only: the ladder grade (index into LADDER) the first easy wins come from. */
  gentle?: number;
  /** Answer formats already shown in this warm-up. */
  shown?: AnswerFormat[];
}

export function startPlacement(chip: string): Placement {
  const c = START_CHIPS.find((s) => s.id === chip) ?? START_CHIPS[2];
  const g = Math.floor(c.x / 3);
  // The climb begins on the chip grade's starting problems, after two easy wins from the grade below.
  return { x: g * 3, step: c.id === '?' ? 4 : 3, lastDir: 0, flipped: false, n: 0, after: [], asked: [], gentle: Math.max(0, g - 1), shown: [] };
}

/** The warm-up opens with this many easy wins before it starts to climb. */
export const GENTLE_FIRST = 2;
/** Until this many questions are done, answers are whole numbers or taps only. */
export const PLAIN_FIRST = 4;

/**
 * Easy-win skills per grade for the first two questions: whole numbers a kid can do in their
 * head. They come from the grade below the chip (Grade 2's own start for the lowest chips).
 */
export const GENTLE_SKILLS: Partial<Record<GradeId, string[]>> = {
  '2': ['g2-add-1d', 'g2-add3', 'g2-skip', 'g2-arrays'],
  '3': ['g3-mult', 'g3-div', 'g3-missing', 'g3-round'],
  '4': ['g4-pattern', 'g4-area-missing', 'g4-div'],
  '5': ['g5-order', 'g5-volume'],
  '6': ['g6-rate', 'g6-abs', 'g6-onestep', 'g6-eval'],
  '7': ['g7-angles', 'g7-scale'],
  '8': ['g8-roots', 'g8-pythag'],
};
/** The biggest number an easy-win question may show or ask for. */
export const gentleCap = (g: GradeId): number => (g === '2' ? 60 : 100);

/** How an answer is given, beyond plain whole numbers and taps: each needs showing once. */
export type AnswerFormat = 'frac' | 'decimal' | 'negative' | 'pair';

/** The answer formats a problem's pad offers that a kid must have been shown first. */
export function answerFormats(p: Problem): AnswerFormat[] {
  const a = p.answer;
  if (a.kind === 'choice') return [];
  const out: AnswerFormat[] = [];
  if (a.kind === 'pair') out.push('pair');
  if (a.kind === 'frac' || a.keys?.includes('/')) out.push('frac');
  if (a.keys?.includes('.')) out.push('decimal');
  if (a.keys?.includes('-')) out.push('negative');
  return out;
}

/** True for an easy win: a whole-number answer and nothing on the card above `cap`, no fractions or decimals. */
export function isGentle(p: Problem, cap: number): boolean {
  const a = p.answer;
  if (a.kind !== 'num' || a.keys?.length || !Number.isInteger(a.value) || a.value < 0 || a.value > cap) return false;
  const words = `${p.text} ${p.big ?? ''}`;
  if (/\d\s*\/\s*\d|\d\.\d|\d,\d/.test(words)) return false;
  return (words.match(/\d+/g) ?? []).every((n) => Number(n) <= cap);
}

export interface WarmPick {
  skill: MathSkill;
  level: 0 | 1 | 2;
  problem: Problem;
  /** Answer formats this warm-up has not shown yet: the screen shows how to type them. */
  intro: AnswerFormat[];
}

/**
 * The next warm-up question. The first two are easy wins from the grade below the chip. Then
 * each comes from the grade at the current step, a skill not asked yet, at the current level;
 * the first four never need more than whole numbers or a tap.
 */
export function placementPick(pl: Placement, rand: Rand): WarmPick {
  const done = (skill: MathSkill, level: 0 | 1 | 2, problem: Problem): WarmPick => {
    pl.asked.push(skill.id);
    const shown = (pl.shown ??= []);
    const intro = answerFormats(problem).filter((f) => !shown.includes(f));
    shown.push(...intro);
    return { skill, level, problem, intro };
  };
  const easy = (gi: number): WarmPick => {
    const grade = LADDER[Math.min(gi, 6)];
    const all = (GENTLE_SKILLS[grade] ?? []).map((id) => SKILLS.find((s) => s.id === id)).filter((s): s is MathSkill => !!s);
    const fresh = all.filter((s) => !pl.asked.includes(s.id));
    const list = fresh.length ? fresh : all;
    let skill = pickOne(list, rand);
    let problem = skill.gen(rand, 0);
    for (let i = 0; i < 200 && !isGentle(problem, gentleCap(grade)); i++) {
      skill = pickOne(list, rand);
      problem = skill.gen(rand, 0);
    }
    return done(skill, 0, problem);
  };
  if (pl.gentle !== undefined && pl.n < GENTLE_FIRST) return easy(pl.gentle);
  const grade = gradeAt(pl.x);
  const level = levelAt(pl.x);
  const inGrade = SKILLS.filter((s) => s.grade === grade);
  const fresh = inGrade.filter((s) => !pl.asked.includes(s.id));
  const list = fresh.length ? fresh : inGrade;
  if (pl.n >= PLAIN_FIRST) {
    const skill = pickOne(list, rand);
    return done(skill, level, skill.gen(rand, level));
  }
  for (let i = 0; i < 200; i++) {
    const skill = pickOne(list, rand);
    const problem = skill.gen(rand, level);
    if (!answerFormats(problem).length) return done(skill, level, problem);
  }
  return easy(Math.floor(pl.x / 3));
}

/** Right: a jump up. Wrong (or skipped): a jump down. Jumps shrink each time the direction flips. */
export function placementAnswer(pl: Placement, right: boolean): void {
  // The easy wins don't climb: a miss there only starts the climb one step lower.
  if (pl.gentle !== undefined && pl.n < GENTLE_FIRST) {
    if (!right) pl.x = clampStep(pl.x - 1);
    pl.n++;
    return;
  }
  const dir = right ? 1 : -1;
  if (pl.lastDir && dir !== pl.lastDir) {
    pl.step = Math.max(1, pl.step - 1);
    pl.flipped = true;
  }
  pl.lastDir = dir;
  if (pl.flipped) pl.after.push(pl.x);
  pl.x = clampStep(pl.x + dir * pl.step);
  pl.n++;
}

export const placementDone = (pl: Placement): boolean => pl.n >= PLACEMENT_SIZE;

/**
 * Where Just Play starts: halfway between the average of the steps around where answers flipped
 * and the last step (the best guess from few questions), one level
 * lower so the first questions feel winnable. All right climbs; all wrong starts at the bottom.
 */
export function placementResult(pl: Placement): number {
  const pts = [...pl.after, pl.x];
  const avg = pts.reduce((a, b) => a + b, 0) / pts.length;
  return clampStep(Math.floor((avg + pl.x) / 2) - 1);
}

export function newClimb(chip: string, x: number, day: string): Climb {
  return { x, top: x, start: chip, placed: day, recent: [] };
}

// ---------- Just Play mix ----------

/** A right answer climbs a quarter step; a wrong one slips half a step (aims near 2 of 3 right). */
export const UP = 0.25;
export const DOWN = 0.5;

export interface Pick {
  skill: MathSkill;
  level: 0 | 1 | 2;
  /** Why it came up: the current grade, a quick review from below, or a teacher's assignment. */
  why: 'climb' | 'review' | 'assigned';
}

/**
 * The next Just Play question. Mostly the current grade (skipping mastered skills and the last
 * few played); now and then a review from the grade below; and when a teacher or grown-up
 * assigned skills, about one in three comes from that list until each is mastered.
 */
export function justPick(c: Climb, skills: Record<string, SkillRecord>, assigned: string[], rand: Rand): Pick {
  const recent = c.recent ?? [];
  const notRecent = (s: MathSkill): boolean => !recent.includes(s.id);
  // In the wing's order (soonest goal first): one of the first three, so the nearest goal leads.
  const todo = assigned
    .map((id) => SKILLS.find((s) => s.id === id))
    .filter((s): s is MathSkill => !!s && !mastered(skills[s.id]) && notRecent(s))
    .slice(0, 3);
  const remember = (p: Pick): Pick => {
    c.recent = [...recent, p.skill.id].slice(-4);
    return p;
  };
  if (todo.length && rand() < 0.34) {
    const skill = pickOne(todo, rand);
    return remember({ skill, level: levelFor(skills[skill.id]?.s ?? 0), why: 'assigned' });
  }
  let x = clampStep(c.x);
  let g = Math.floor(x / 3);
  if (g > 0 && rand() < 0.15) {
    const below = SKILLS.filter((s) => s.grade === LADDER[g - 1] && notRecent(s));
    if (below.length) return remember({ skill: weightedSkill(below, skills, rand), level: 2, why: 'review' });
  }
  // A grade with every skill mastered is done: move on to the next one.
  for (; g < LADDER.length; g++) {
    const open = SKILLS.filter((s) => s.grade === LADDER[g] && !mastered(skills[s.id]));
    if (open.length) break;
  }
  if (g >= LADDER.length) g = LADDER.length - 1;
  if (g * 3 > x) {
    x = g * 3;
    c.x = x;
    c.top = Math.max(c.top, x);
  }
  const all = SKILLS.filter((s) => s.grade === LADDER[g]);
  const open = all.filter((s) => !mastered(skills[s.id]));
  const pool = open.filter(notRecent);
  const skill = weightedSkill(pool.length ? pool : open.length ? open : all, skills, rand);
  // A skill the kid already scores well on gets its harder problems, even early in a grade.
  const level = Math.max(levelAt(x), levelFor(skills[skill.id]?.s ?? 0)) as 0 | 1 | 2;
  return remember({ skill, level, why: 'climb' });
}

/** Moves the climb after an answer. Says so when the kid reached a new grade for the first time. */
export function justAnswer(c: Climb, right: boolean): { newGrade: GradeId | null } {
  const before = Math.floor(c.top / 3);
  c.x = clampStep(c.x + (right ? UP : -DOWN));
  c.top = Math.max(c.top, c.x);
  const after = Math.floor(c.top / 3);
  return { newGrade: after > before ? LADDER[after] : null };
}

/** Stars for the step inside a grade: ★☆☆ start, ★★☆ middle, ★★★ challenge. */
export const stepStars = (x: number): number => levelAt(x) + 1;

/** The skill to go on with: the last one practiced that isn't mastered yet, else the first not tried. */
export function nextSkill(list: MathSkill[], skills: Record<string, SkillRecord>): MathSkill | null {
  const open = list.filter((s) => !(skills[s.id]?.mastered || (skills[s.id]?.best ?? 0) >= MASTERED));
  const going = open.filter((s) => skills[s.id]?.n).sort((a, b) => (skills[b.id].last > skills[a.id].last ? 1 : skills[b.id].last < skills[a.id].last ? -1 : 0));
  return going[0] ?? open[0] ?? null;
}
