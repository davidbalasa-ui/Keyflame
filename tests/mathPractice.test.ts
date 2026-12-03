import { describe, expect, it } from 'vitest';
import { nextSkill } from '../src/game/mathClimb';
import { skillsIn } from '../src/game/mathSkills/catalog';
import { newRecord, noteSkillAnswer, type SkillRecord } from '../src/game/smartScore';
import { fallSeconds } from '../src/game/meteorPace';

describe('Math review fixes (Gemini 2026-12-03)', () => {
  it('Go picks the last skill practiced that is not mastered, else the first not tried', () => {
    const list = skillsIn('6');
    expect(nextSkill(list, {})?.id).toBe(list[0].id);
    const skills: Record<string, SkillRecord> = {
      [list[0].id]: { s: 100, best: 100, n: 20, right: 20, last: '2026-12-03', mastered: '2026-12-03' },
      [list[2].id]: { s: 40, best: 50, n: 8, right: 5, last: '2026-12-01' },
      [list[3].id]: { s: 20, best: 20, n: 3, right: 2, last: '2026-12-02' },
    };
    expect(nextSkill(list, skills)?.id).toBe(list[3].id);
    const all = Object.fromEntries(list.map((s) => [s.id, { s: 100, best: 100, n: 9, right: 9, last: '', mastered: 'x' }]));
    expect(nextSkill(list, all)).toBeNull();
  });

  it('a hint never lowers the score; a right answer after it climbs half as far', () => {
    const a = newRecord();
    const b = newRecord();
    noteSkillAnswer(a, true, 'd');
    noteSkillAnswer(b, true, 'd', true);
    expect(a.s).toBe(10);
    expect(b.s).toBe(5);
  });

  it('meteors carrying long numbers fall slower', () => {
    const short = fallSeconds({ text: 'Subtract.', big: '64 − 35', answer: { kind: 'num', value: 29 }, steps: [] }, 1);
    const long = fallSeconds({ text: 'Subtract.', big: '6408 − 3516', answer: { kind: 'num', value: 2892 }, steps: [] }, 1);
    expect(long - short).toBeGreaterThanOrEqual(5);
  });
});
