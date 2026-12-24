import { describe, expect, it } from 'vitest';
import { GENTLE_FIRST, GENTLE_SKILLS, PLAIN_FIRST, answerFormats, gentleCap, isGentle, LADDER, PLACEMENT_SIZE, TOP, gradeAt, justAnswer, justPick, levelAt, newClimb, placementAnswer, placementDone, placementPick, placementResult, startPlacement, START_CHIPS } from '../src/game/mathClimb';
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

  it('asks six questions, each from the grade at the current step, never the same skill twice', () => {
    const pl = startPlacement('4');
    const rand = seeded(7);
    const seen = new Set<string>();
    let n = 0;
    while (!placementDone(pl)) {
      const at = pl.x;
      const { skill, level } = placementPick(pl, rand);
      if (n >= GENTLE_FIRST) {
        expect(skill.grade).toBe(gradeAt(at));
        expect(level).toBe(levelAt(at));
      }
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
    pl.n = GENTLE_FIRST;
    placementAnswer(pl, true);
    expect(pl.x).toBeGreaterThan(x0);
    const x1 = pl.x;
    placementAnswer(pl, false);
    expect(pl.x).toBeLessThan(x1);
  });

  it('lands near what the kid can really do, from a grade within two of theirs', () => {
    for (const chip of START_CHIPS.filter((c) => c.id !== '?')) {
      for (let skill = 0; skill <= TOP; skill++) {
        if (Math.abs(skill - chip.x) > 6) continue;
        const at = place(chip.id, skill);
        expect(Math.abs(at - skill), `${chip.id} ${skill}`).toBeLessThanOrEqual(3);
        expect(at, `${chip.id} ${skill}`).toBeLessThanOrEqual(skill + 1);
      }
    }
  });

  it('all right climbs three grades or more, all wrong starts near the bottom', () => {
    expect(place('3', TOP)).toBeGreaterThanOrEqual(3 + 9);
    expect(place('3', -1)).toBe(0);
  });
});

describe('Just Play warm-up: a gentle start for every grade chip', () => {
  const gradeIndex = (x: number): number => Math.floor(x / 3);

  it('the easy-win skills exist, in grades 2 to 8', () => {
    for (const [g, ids] of Object.entries(GENTLE_SKILLS)) {
      expect(ids.length).toBeGreaterThanOrEqual(GENTLE_FIRST);
      for (const id of ids) expect(SKILLS.find((s) => s.id === id)?.grade).toBe(g);
    }
  });

  for (const chip of START_CHIPS) {
    it(`chip ${chip.label}: the first two are whole-number easy wins from the grade below (or Grade 2's start)`, () => {
      const from = LADDER[Math.max(0, gradeIndex(chip.x) - 1)];
      for (let seed = 1; seed <= 60; seed++) {
        const rand = seeded(seed);
        const pl = startPlacement(chip.id);
        const ids: string[] = [];
        for (let i = 0; i < GENTLE_FIRST; i++) {
          const q = placementPick(pl, rand);
          expect(q.skill.grade).toBe(from);
          expect(LADDER.indexOf(q.skill.grade)).toBeLessThanOrEqual(gradeIndex(chip.x));
          expect(q.level).toBe(0);
          expect(isGentle(q.problem, gentleCap(from)), `${q.skill.id}: ${q.problem.text} ${q.problem.big ?? ''}`).toBe(true);
          expect(q.intro).toEqual([]);
          ids.push(q.skill.id);
          placementAnswer(pl, true);
        }
        expect(new Set(ids).size).toBe(GENTLE_FIRST);
        // Two easy wins do not move the start; the climb begins on the chip grade's starting problems.
        expect(pl.x).toBe(gradeIndex(chip.x) * 3);
        const q3 = placementPick(pl, rand);
        expect(q3.skill.grade).toBe(LADDER[gradeIndex(chip.x)]);
        expect(q3.level).toBe(0);
      }
    });

    it(`chip ${chip.label}: whole numbers or taps for the first four, and every new answer format is shown first`, () => {
      for (let seed = 1; seed <= 60; seed++) {
        const rand = seeded(seed * 7);
        const pl = startPlacement(chip.id);
        const shown = new Set<string>();
        let n = 0;
        while (!placementDone(pl)) {
          const at = pl.x;
          const q = placementPick(pl, rand);
          const formats = answerFormats(q.problem);
          if (n < PLAIN_FIRST) expect(formats, `${q.skill.id} as question ${n + 1}`).toEqual([]);
          // A format never seen in this warm-up comes with its how-to-type line; a seen one does not repeat it.
          expect(q.intro).toEqual(formats.filter((f) => !shown.has(f)));
          for (const f of formats) shown.add(f);
          // Typed fractions only where the grade at that step teaches fractions.
          if (formats.includes('frac')) expect(SKILLS.some((s) => s.grade === gradeAt(at) && (s.strand === 'Fractions' || s.id === q.skill.id))).toBe(true), expect(q.skill.grade).not.toBe('2');
          placementAnswer(pl, (seed + n) % 3 !== 0);
          n++;
        }
        expect(n).toBe(PLACEMENT_SIZE);
      }
    });
  }

  it('a miss on an easy win only starts the climb one step lower', () => {
    const pl = startPlacement('3');
    placementAnswer(pl, false);
    placementAnswer(pl, true);
    expect(pl.x).toBe(2);
    expect(pl.flipped).toBe(false);
  });

  it('a Grade 2 kid never opens with three-digit sums', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const pl = startPlacement('2');
      const q = placementPick(pl, seeded(seed));
      expect(q.skill.grade).toBe('2');
      expect((`${q.problem.text} ${q.problem.big ?? ''}`.match(/\d+/g) ?? []).every((d) => Number(d) <= 60)).toBe(true);
    }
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
