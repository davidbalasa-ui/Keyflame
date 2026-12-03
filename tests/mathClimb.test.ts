import { describe, expect, it } from 'vitest';
import { LADDER, PLACEMENT_SIZE, TOP, gradeAt, justAnswer, justPick, levelAt, newClimb, placementAnswer, placementDone, placementPick, placementResult, startPlacement, START_CHIPS } from '../src/game/mathClimb';
import { SKILLS } from '../src/game/mathSkills/catalog';
import type { SkillRecord } from '../src/game/smartScore';

/** A seeded random so runs repeat. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

/** A pretend kid who gets everything right up to `skill` steps and wrong above it. */
function place(chip: string, skill: number, rand = seeded(1)): number {
  const pl = startPlacement(chip);
  while (!placementDone(pl)) {
    const at = pl.x;
    placementPick(pl, rand);
    placementAnswer(pl, at <= skill);
  }
  return placementResult(pl);
}

describe('Just Play warm-up', () => {
  it('every grade on the ladder has skills, and every chip starts on the ladder', () => {
    for (const g of LADDER) expect(SKILLS.some((s) => s.grade === g)).toBe(true);
    for (const c of START_CHIPS) expect(c.x).toBeGreaterThanOrEqual(0), expect(c.x).toBeLessThanOrEqual(TOP);
    expect(gradeAt(0)).toBe('2');
    expect(gradeAt(TOP)).toBe('geo');
    expect(levelAt(5)).toBe(2);
  });

  it('asks 10 questions, each from the grade at the current step, never the same skill twice', () => {
    const pl = startPlacement('4');
    const rand = seeded(7);
    const seen = new Set<string>();
    let n = 0;
    while (!placementDone(pl)) {
      const at = pl.x;
      const { skill, level } = placementPick(pl, rand);
      expect(skill.grade).toBe(gradeAt(at));
      expect(level).toBe(levelAt(at));
      expect(seen.has(skill.id)).toBe(false);
      seen.add(skill.id);
      placementAnswer(pl, n % 2 === 0);
      n++;
    }
    expect(n).toBe(PLACEMENT_SIZE);
  });

  it('gets harder after a right answer and easier after a wrong one', () => {
    const pl = startPlacement('4');
    const x0 = pl.x;
    placementAnswer(pl, true);
    expect(pl.x).toBeGreaterThan(x0);
    const x1 = pl.x;
    placementAnswer(pl, false);
    expect(pl.x).toBeLessThan(x1);
  });

  it('lands near what the kid can really do, whatever grade they tapped', () => {
    for (const chip of ['1', '3', '5', '8', '?']) {
      for (const skill of [3, 9, 15]) {
        const at = place(chip, skill);
        expect(Math.abs(at - skill)).toBeLessThanOrEqual(3);
        expect(at).toBeLessThanOrEqual(skill);
      }
    }
  });

  it('all right climbs high, all wrong starts at the bottom', () => {
    expect(place('3', TOP)).toBeGreaterThanOrEqual(TOP - 2);
    expect(place('6', -1)).toBe(0);
  });
});

describe('Just Play mix', () => {
  it('mostly plays the current grade, at least at the current level', () => {
    const c = newClimb('5', 10, '2026-12-03');
    const rand = seeded(3);
    let inGrade = 0;
    for (let i = 0; i < 200; i++) {
      const p = justPick(c, {}, [], rand);
      if (p.why === 'climb') {
        inGrade++;
        expect(p.skill.grade).toBe('5');
        expect(p.level).toBeGreaterThanOrEqual(1);
      } else expect(p.skill.grade).toBe('4');
    }
    expect(inGrade).toBeGreaterThan(150);
  });

  it('does not repeat a skill back to back', () => {
    const c = newClimb('4', 7, '2026-12-03');
    const rand = seeded(11);
    let last = '';
    for (let i = 0; i < 100; i++) {
      const p = justPick(c, {}, [], rand);
      expect(p.skill.id).not.toBe(last);
      last = p.skill.id;
    }
  });

  it('keeps climbing with right answers and only slips a little on a wrong one', () => {
    const c = newClimb('3', 4, '2026-12-03');
    const grades: string[] = [];
    for (let i = 0; i < 40; i++) {
      const r = justAnswer(c, true);
      if (r.newGrade) grades.push(r.newGrade);
    }
    expect(c.x).toBeCloseTo(14);
    expect(grades).toEqual(['4', '5', '6']);
    justAnswer(c, false);
    expect(c.x).toBeCloseTo(13.5);
    expect(c.top).toBeCloseTo(14);
  });

  it('skips a grade where every skill is mastered', () => {
    const skills: Record<string, SkillRecord> = {};
    for (const s of SKILLS.filter((s) => s.grade === '2')) skills[s.id] = { s: 100, best: 100, n: 20, right: 20, last: '', mastered: '2026-12-01' };
    const c = newClimb('2', 1, '2026-12-03');
    const p = justPick(c, skills, [], () => 0.5);
    expect(p.skill.grade).toBe('3');
    expect(c.x).toBe(3);
  });

  it('mixes in unmastered teacher assignments, about one in three', () => {
    const assigned = SKILLS.filter((s) => s.grade === '7').slice(0, 3).map((s) => s.id);
    const c = newClimb('3', 4, '2026-12-03');
    const rand = seeded(5);
    let n = 0;
    for (let i = 0; i < 300; i++) if (justPick(c, {}, assigned, rand).why === 'assigned') n++;
    expect(n).toBeGreaterThan(60);
    expect(n).toBeLessThan(130);
    const done: Record<string, SkillRecord> = Object.fromEntries(assigned.map((id) => [id, { s: 100, best: 100, n: 9, right: 9, last: '', mastered: 'x' }]));
    for (let i = 0; i < 50; i++) expect(justPick(c, done, assigned, rand).why).not.toBe('assigned');
  });
});
