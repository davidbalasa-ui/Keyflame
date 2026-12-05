// Where Meteor Defense and Practice get their problems: one picked skill (its SmartScore on top),
// or the Just Play mix (a grade-and-stars climb badge on top, the skill changing each question).

import { gradeAt, justAnswer, justPick, stepStars } from '../game/mathClimb';
import { GEN_VERSION, buildProblem, newSeed, problemKind } from '../game/mathSeed';
import { cleanGiven, needsHand, noteSticky, type HandRun } from '../game/stickySpots';
import { activeDragon } from '../game/progress';
import { SKILLS, gradeLabel, skillById } from '../game/mathSkills/catalog';
import type { GradeId, MathSkill, Problem } from '../game/mathSkills/types';
import { exampleFirst } from '../game/mathExample';
import { FRESH_ROUND, FRESH_SKILLS, dueSkills, noteFresh } from '../game/keepFresh';
import { addSkillSecs, levelFor, newRecord, noteSkillAnswer, type SkillRecord } from '../game/smartScore';
import { today } from '../save/store';
import { persist, profile } from './app';
import { h, replay } from './dom';
import { drillState } from './drillParts';
import { scoreBar } from './screens/mathSkill';
import { assignedTodo, flushSkillFlags } from './classMath';

export interface MathFeed {
  /** True for Just Play: a mastered skill doesn't end the round. */
  readonly just: boolean;
  /** The heading over the game, short (Meteor Defense) and with the grade (Practice). */
  readonly title: string;
  readonly fullTitle: string;
  /** The SmartScore bar, or the climb badge. */
  readonly head: HTMLElement;
  /** The grade of the problem now on screen (Calm mode starts on for grades 2 and 3). */
  grade(): GradeId;
  /** A new problem: the same skill, or the next one in the mix. With `stories`, some come as dragon stories. */
  next(o?: { stories?: boolean }): { problem: Problem; level: 0 | 1 | 2; tag: HTMLElement | null };
  /** A fresh problem from the same skill as now, after a wrong answer's steps. */
  again(o?: { stories?: boolean }): { problem: Problem; level: 0 | 1 | 2 };
  /** A plain starter problem from the skill now on screen, for See an example (null before the first one). */
  example(): Problem | null;
  /** The skill of the problem on screen (null before the first one). */
  skillId(): string | null;
  /** True when this round should open with a worked example (a skill's first visit, grades 2 to 5). */
  readonly firstLook?: boolean;
  /** The skill's SmartScore now (one picked skill only), for the finish card's climb. */
  score?(): number;
  /** Keep it fresh: the round ends after this many questions. */
  readonly limit?: number;
  /** Keep it fresh: saves the round once, and gives the finish card's title and line. */
  wrapUp?(): { title: string; praise: string } | null;
  /** Scores the answer. `newGrade` is set when Just Play reached a grade for the first time. */
  answer(right: boolean, hinted?: boolean, info?: AnswerInfo): { masteredNow: boolean; newGrade: GradeId | null };
}

/** The problem on screen and what the kid answered, so a miss can be noted as a sticky-spot sample. */
export interface AnswerInfo {
  problem: Problem;
  given: string;
}

/** How each problem was built (skill, level, seed, story), kept beside it for sticky spots. */
const built = new WeakMap<Problem, { skill: string; level: 0 | 1 | 2; seed: number; story: boolean }>();

/** A problem from the skill, built from a fresh seed: now and then (Practice only) as a story from the kid's own dragon world. */
function gen(skill: MathSkill, level: 0 | 1 | 2, stories = false): Problem {
  const seed = newSeed();
  const b = buildProblem(skill.id, level, seed, stories, activeDragon(profile()));
  const problem = b?.problem ?? skill.gen(Math.random, level);
  built.set(problem, { skill: skill.id, level, seed, story: !!b?.story });
  return problem;
}

const recFor = (id: string): SkillRecord => {
  const st = drillState(profile(), 'math');
  return ((st.skills ??= {})[id] ??= newRecord());
};

export function skillFeed(skillId: string): MathFeed {
  const skill = skillById(skillId) as MathSkill;
  const rec = recFor(skill.id);
  const bar = scoreBar(rec.s);
  const make = (o?: { stories?: boolean }): { problem: Problem; level: 0 | 1 | 2 } => {
    const level = levelFor(rec.s);
    return { problem: gen(skill, level, o?.stories), level };
  };
  return {
    just: false,
    title: skill.title,
    fullTitle: `${gradeLabel(skill.grade)} · ${skill.title}`,
    head: bar.el,
    grade: () => skill.grade,
    next: (o) => ({ ...make(o), tag: null }),
    again: make,
    example: () => skill.gen(Math.random, 0),
    skillId: () => skill.id,
    firstLook: exampleFirst(skill.grade, rec.n),
    score: () => rec.s,
    answer(right, hinted = false) {
      const res = noteSkillAnswer(rec, right, today(), hinted);
      bar.set(rec.s, res.after - res.before);
      return { masteredNow: res.masteredNow, newGrade: null };
    },
  };
}

/** "Grade 4 ★★☆": where the Just Play climb is now. */
export function climbBadge(x: number): { el: HTMLElement; set: (x: number) => void } {
  const g = h('strong', { class: 'cb-grade' });
  const stars = h('span', { class: 'cb-stars', 'aria-hidden': 'true' });
  const el = h('div', { class: 'climb-badge', role: 'status' }, g, stars);
  const set = (at: number): void => {
    const n = stepStars(at);
    g.textContent = gradeLabel(gradeAt(at));
    stars.textContent = '★'.repeat(n) + '☆'.repeat(3 - n);
    el.setAttribute('aria-label', `${gradeLabel(gradeAt(at))}, step ${n} of 3`);
  };
  set(x);
  return { el, set };
}

export function justFeed(): MathFeed | null {
  const st = drillState(profile(), 'math');
  const c = st.climb;
  if (!c) return null;
  const badge = climbBadge(c.x);
  let skill: MathSkill = skillById(c.recent?.at(-1) ?? '') ?? (null as unknown as MathSkill);
  let level: 0 | 1 | 2 = 0;
  return {
    just: true,
    title: '▶ Just play',
    fullTitle: '▶ Just play',
    head: badge.el,
    grade: () => (skill ? skill.grade : gradeAt(c.x)),
    next(o) {
      const pick = justPick(c, st.skills ?? {}, assignedTodo(profile()), Math.random);
      skill = pick.skill;
      level = pick.level;
      persist();
      const tag = h('div', { class: `jp-tag jp-${pick.why}` }, pick.why === 'assigned' ? '📌 ' : pick.why === 'review' ? '↺ ' : '', `${gradeLabel(skill.grade)} · ${skill.title}`);
      return { problem: gen(skill, level, o?.stories), level, tag };
    },
    again: (o) => ({ problem: gen(skill, level, o?.stories), level }),
    example: () => (skill ? skill.gen(Math.random, 0) : null),
    skillId: () => skill?.id ?? null,
    answer(right, hinted = false) {
      const res = noteSkillAnswer(recFor(skill.id), right, today(), hinted);
      const { newGrade } = justAnswer(c, right);
      badge.set(c.x);
      if (newGrade) replay(badge.el, 'pop');
      return { masteredNow: res.masteredNow, newGrade };
    },
  };
}

/** Mastered skills due for a Keep it fresh check, today. */
export const freshDue = (): string[] => dueSkills(drillState(profile(), 'math').skills ?? {}, today()).filter((id) => skillById(id));

/**
 * Keep it fresh: a short mixed round of mastered skills that are due for a check, at their
 * hardest level. It never moves a SmartScore or takes a star; it only sets when each comes back.
 */
export function freshFeed(): MathFeed | null {
  const ids = freshDue().slice(0, FRESH_SKILLS);
  if (!ids.length) return null;
  // Mixed, never the same skill twice in a row when there's more than one.
  const order = Array.from({ length: FRESH_ROUND }, (_, i) => ids[i % ids.length]);
  const tally = new Map(ids.map((id) => [id, { right: 0, asked: 0 }]));
  let at = -1;
  let skill = skillById(ids[0]) as MathSkill;
  let saved: { title: string; praise: string } | null = null;
  const dots = h('span', { class: 'fresh-dots', 'aria-hidden': 'true' });
  const head = h('div', { class: 'fresh-badge', role: 'status' }, dots);
  let done = 0;
  const draw = (): void => {
    dots.textContent = '●'.repeat(Math.min(done, FRESH_ROUND)) + '○'.repeat(Math.max(0, FRESH_ROUND - done));
    head.setAttribute('aria-label', `Keep it fresh, ${done} of ${FRESH_ROUND} answered`);
  };
  draw();
  return {
    just: false,
    limit: FRESH_ROUND,
    title: '🌱 Keep it fresh',
    fullTitle: '🌱 Keep it fresh',
    head,
    grade: () => skill.grade,
    next(o) {
      at++;
      skill = skillById(order[at % order.length]) as MathSkill;
      const tag = h('div', { class: 'jp-tag jp-fresh' }, '⭐ ', `${gradeLabel(skill.grade)} · ${skill.title}`);
      return { problem: gen(skill, 2, o?.stories), level: 2, tag };
    },
    again: (o) => ({ problem: gen(skill, 2, o?.stories), level: 2 }),
    example: () => (at >= 0 ? skill.gen(Math.random, 0) : null),
    skillId: () => (at >= 0 ? skill.id : null),
    answer(right) {
      const t = tally.get(skill.id)!;
      t.asked++;
      if (right) t.right++;
      done++;
      draw();
      return { masteredNow: false, newGrade: null };
    },
    wrapUp() {
      if (saved) return saved;
      const day = today();
      const asked = [...tally].filter(([, t]) => t.asked > 0);
      if (!asked.length) return null;
      const results = asked.map(([id, t]) => noteFresh(recFor(id), t.right, t.asked, day));
      persist();
      const strong = results.filter((r) => r === 'stronger').length;
      const n = asked.length;
      saved =
        strong === n
          ? { title: 'Still sharp! 🌱', praise: n === 1 ? 'You still remember a skill you mastered.' : `You still remember all ${n} skills you mastered.` }
          : { title: 'Round done!', praise: strong ? `${strong} of ${n} still sharp. The others come back soon for another look.` : 'Those come back soon for another look. Remembering grows with practice.' };
      return saved;
    },
  };
}

/** Picks the feed for a screen: 'just' is the Just Play mix, 'fresh' is Keep it fresh (each falls back to a skill). */
export const feedFor = (src: string): MathFeed =>
  timed((src === 'just' ? justFeed() : src === 'fresh' ? freshFeed() : null) ?? skillFeed(skillById(src)?.id ?? SKILLS[0].id));

/**
 * Wraps a feed to note, per answer: practice time per skill (from the problem showing to its
 * answer, at most 30 s; smartScore.addSkillSecs), sticky-spot misses with the question's seed,
 * and "needs a hand" moments. Then tells the wing (classMath.flushSkillFlags) when one starts.
 */
function timed(f: MathFeed): MathFeed {
  let shown = Date.now();
  const runs = new Map<string, HandRun>();
  const mark = <T,>(x: T): T => ((shown = Date.now()), x);
  return {
    ...f,
    next: (o) => mark(f.next(o)),
    again: (o) => mark(f.again(o)),
    answer(right, hinted, info) {
      const id = f.skillId();
      const rec = id ? recFor(id) : null;
      if (rec) addSkillSecs(rec, (Date.now() - shown) / 1000);
      const run = id ? (runs.get(id) ?? { missRow: 0, startScore: rec?.n ? rec.s : null, hints: 0 }) : null;
      const res = f.answer(right, hinted, info);
      const st = drillState(profile(), 'math');
      let tell = false;
      const meta = info ? built.get(info.problem) : undefined;
      if (meta && info) {
        const opts = info.problem.answer.kind === 'choice' ? info.problem.answer.options : undefined;
        const sample = right ? null : { seed: meta.seed, lv: meta.level, story: meta.story, gv: GEN_VERSION, given: cleanGiven(info.given, opts) };
        tell = noteSticky((st.sticky ??= {}), meta.skill, problemKind(info.problem, meta.level), right, sample, Date.now()) || tell;
      }
      if (id && run && rec) {
        run.missRow = right ? 0 : run.missRow + 1;
        if (hinted) run.hints++;
        runs.set(id, run);
        const why = needsHand(run, rec.s);
        if (why && !(st.help && st.help.skill === id && Date.now() - st.help.at < 10 * 60e3)) {
          st.help = { at: Date.now(), why, skill: id, unsent: true };
          tell = true;
        }
      }
      if (tell) {
        persist();
        void flushSkillFlags();
      }
      return res;
    },
  };
}

/** A quick "Grade 5!" over the game when Just Play climbs into a new grade. */
export function gradeUp(host: HTMLElement, g: GradeId): void {
  host.querySelector('.jp-up')?.remove();
  const el = h('div', { class: 'jp-up', role: 'status' }, `🔥 ${gradeLabel(g)}!`);
  host.append(el);
  window.setTimeout(() => el.remove(), 2200);
}
