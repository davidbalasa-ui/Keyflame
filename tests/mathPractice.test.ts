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

describe('ChatGPT review fixes (issue #123)', () => {
  it('rounds 1.005 to the nearest hundredth as 1.01, and every rounding answer matches whole-number rounding', async () => {
    const { GRADE5 } = await import('../src/game/mathSkills/grade5');
    const skill = GRADE5.find((s) => s.id === 'g5-dec-round')!;
    // int(r, 1000, 99999) -> 1005 needs r just above (1005 - 1000) / 99000; pick() hundredth needs r near 1.
    let seq = [5.5 / 99000, 0.99];
    const p = skill.gen(() => seq.shift() ?? 0.5, 0);
    expect(p.big).toBe('1.005');
    expect(p.text).toContain('hundredth');
    expect(p.answer).toMatchObject({ kind: 'num', value: 1.01 });
    for (let i = 0; i < 500; i++) {
      const q = skill.gen(Math.random, 1);
      const t = Math.round(Number(q.big!.replace(/,/g, '')) * 1000);
      const places = q.text.includes('hundredth') ? 2 : q.text.includes('tenth') ? 1 : 0;
      const d = 10 ** (3 - places);
      const want = Math.floor((t + d / 2) / d) / 10 ** places;
      expect((q.answer as { value: number }).value).toBeCloseTo(want, 9);
    }
  });

  it('two-digit division steps teach partial quotients that add up', async () => {
    const { divSteps } = await import('../src/game/mathSkills/grade5');
    expect(divSteps(1288, 23)).toEqual(['How many 23s fit? Take big chunks first.', '23 × 50 = 1150, 138 left', '23 × 6 = 138, 0 left', '50 + 6 = 56']);
    expect(divSteps(23 * 407, 23).at(-1)).toBe('400 + 7 = 407');
  });
});
