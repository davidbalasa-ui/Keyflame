import { describe, expect, it } from 'vitest';
import { SKILLS } from '../src/game/mathSkills/catalog';
import { gradeAt, LADDER } from '../src/game/mathClimb';
import { AREAS, areaGrade, areaOf, areaSkills, checkInAnswer, checkInDone, checkInDue, checkInPick, checkInResult, gradesGrown, nextSkills, PER_AREA, startCheckIn } from '../src/game/checkIn';
import { mulberry32 } from '../src/game/mathSeed';

describe('check-in', () => {
  it('puts every skill in an area', () => {
    expect(SKILLS.filter((s) => !areaOf(s)).map((s) => s.id)).toEqual([]);
  });

  it('asks from a grade with a skill in the area, never above the kid\'s step while a lower grade has one', () => {
    for (const a of AREAS)
      for (let x = 0; x < LADDER.length * 3; x++) {
        const g = areaGrade(a.id, x);
        expect(areaSkills(a.id, g).length, `${a.id} ${x}`).toBeGreaterThanOrEqual(1);
        const below = LADDER.slice(0, LADDER.indexOf(gradeAt(x)) + 1).some((l) => areaSkills(a.id, l).length);
        if (below) expect(LADDER.indexOf(g), `${a.id} ${x}`).toBeLessThanOrEqual(LADDER.indexOf(gradeAt(x)));
      }
    // A grade 3 kid in "Algebra and data" gets bar graphs, not 3x + 5.
    expect(areaGrade('alg', LADDER.indexOf('3') * 3)).toBe('3');
    expect(areaGrade('alg', LADDER.indexOf('4') * 3)).toBe('3');
  });

  it('runs 3 questions per area, each from its area, and climbs for a kid who gets them right', () => {
    const ci = startCheckIn('3', '2026-12-04');
    const r = mulberry32(3);
    let n = 0;
    while (!checkInDone(ci)) {
      const q = checkInPick(ci, r);
      expect(areaOf(q.skill)).toBe(q.area);
      checkInAnswer(ci, true);
      n++;
    }
    expect(n).toBe(PER_AREA * AREAS.length);
    expect(n).toBeLessThanOrEqual(12);
    const res = checkInResult(ci);
    for (const a of AREAS) expect(res[a.id]).toBeGreaterThan(4);
  });

  it('lands low for misses and suggests skills from the lowest area first', () => {
    const ci = startCheckIn('5', '2026-12-04');
    const r = mulberry32(1);
    while (!checkInDone(ci)) {
      const area = checkInPick(ci, r).area;
      checkInAnswer(ci, area !== 'frac');
    }
    const res = checkInResult(ci);
    expect(res.frac).toBeLessThan(res.num);
    const next = nextSkills(res, {});
    expect(next.length).toBe(3);
    expect(areaOf(SKILLS.find((s) => s.id === next[0])!)).toBe('frac');
  });

  it('counts growth only in whole grades, and offers a new check-in after 30 days', () => {
    expect(gradesGrown(4, 5)).toBe(0);
    expect(gradesGrown(4, 7)).toBe(1);
    expect(gradesGrown(7, 4)).toBe(0);
    expect(checkInDue(undefined, '2026-12-04')).toBe(true);
    expect(checkInDue('2026-11-10', '2026-12-04')).toBe(false);
    expect(checkInDue('2026-11-04', '2026-12-04')).toBe(true);
  });
});
