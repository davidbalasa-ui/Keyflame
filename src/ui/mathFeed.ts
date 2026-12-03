// Where Meteor Defense and Practice get their problems: one picked skill (its SmartScore on top),
// or the Just Play mix (a grade-and-stars climb badge on top, the skill changing each question).

import { gradeAt, justAnswer, justPick, stepStars } from '../game/mathClimb';
import { SKILLS, gradeLabel, skillById } from '../game/mathSkills/catalog';
import type { GradeId, MathSkill, Problem } from '../game/mathSkills/types';
import { levelFor, newRecord, noteSkillAnswer, type SkillRecord } from '../game/smartScore';
import { today } from '../save/store';
import { persist, profile } from './app';
import { h, replay } from './dom';
import { drillState } from './drillParts';
import { scoreBar } from './screens/mathSkill';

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
  /** A new problem: the same skill, or the next one in the mix. */
  next(): { problem: Problem; level: 0 | 1 | 2; tag: HTMLElement | null };
  /** A fresh problem from the same skill as now, after a wrong answer's steps. */
  again(): { problem: Problem; level: 0 | 1 | 2 };
  /** Scores the answer. `newGrade` is set when Just Play reached a grade for the first time. */
  answer(right: boolean, hinted?: boolean): { masteredNow: boolean; newGrade: GradeId | null };
}

const recFor = (id: string): SkillRecord => {
  const st = drillState(profile(), 'math');
  return ((st.skills ??= {})[id] ??= newRecord());
};

export function skillFeed(skillId: string): MathFeed {
  const skill = skillById(skillId) as MathSkill;
  const rec = recFor(skill.id);
  const bar = scoreBar(rec.s);
  const make = (): { problem: Problem; level: 0 | 1 | 2 } => {
    const level = levelFor(rec.s);
    return { problem: skill.gen(Math.random, level), level };
  };
  return {
    just: false,
    title: skill.title,
    fullTitle: `${gradeLabel(skill.grade)} · ${skill.title}`,
    head: bar.el,
    grade: () => skill.grade,
    next: () => ({ ...make(), tag: null }),
    again: make,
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
    next() {
      const pick = justPick(c, st.skills ?? {}, st.assigned?.items ?? [], Math.random);
      skill = pick.skill;
      level = pick.level;
      persist();
      const tag = h('div', { class: `jp-tag jp-${pick.why}` }, pick.why === 'assigned' ? '📌 ' : pick.why === 'review' ? '↺ ' : '', `${gradeLabel(skill.grade)} · ${skill.title}`);
      return { problem: skill.gen(Math.random, level), level, tag };
    },
    again: () => ({ problem: skill.gen(Math.random, level), level }),
    answer(right, hinted = false) {
      const res = noteSkillAnswer(recFor(skill.id), right, today(), hinted);
      const { newGrade } = justAnswer(c, right);
      badge.set(c.x);
      if (newGrade) replay(badge.el, 'pop');
      return { masteredNow: res.masteredNow, newGrade };
    },
  };
}

/** Picks the feed for a screen: 'just' is the Just Play mix (falls back to nothing if not warmed up). */
export const feedFor = (src: string): MathFeed => (src === 'just' ? justFeed() : null) ?? skillFeed(skillById(src)?.id ?? SKILLS[0].id);

/** A quick "Grade 5!" over the game when Just Play climbs into a new grade. */
export function gradeUp(host: HTMLElement, g: GradeId): void {
  host.querySelector('.jp-up')?.remove();
  const el = h('div', { class: 'jp-up', role: 'status' }, `🔥 ${gradeLabel(g)}!`);
  host.append(el);
  window.setTimeout(() => el.remove(), 2200);
}
