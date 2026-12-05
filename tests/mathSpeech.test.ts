import { describe, expect, it } from 'vitest';
import { SKILLS } from '../src/game/mathSkills/catalog';
import { buildProblem } from '../src/game/mathSeed';
import { sayLine, speakMath, speakSteps } from '../src/game/mathSpeech';

describe('saying math out loud', () => {
  it('reads symbols as words', () => {
    expect(sayLine('48 ÷ 6')).toBe('48 divided by 6');
    expect(sayLine('☐ × 6 = 42')).toBe('what number times 6 equals 42');
    expect(sayLine('508 − 279')).toBe('508 minus 279');
    expect(sayLine('3/4 = ☐/8')).toBe('3 fourths equals how many eighths');
    expect(sayLine('1/2')).toBe('1 half');
    expect(sayLine('−3 + 5')).toBe('negative 3 plus 5');
    expect(sayLine('How long, in cm?')).toBe('How long, in centimeters?');
    expect(sayLine('12 cm')).toBe('12 centimeters');
  });

  it('can say every grade 2 to 5 question', () => {
    const bad: string[] = [];
    for (const s of SKILLS.filter((x) => ['2', '3', '4', '5'].includes(x.grade))) {
      for (const lv of [0, 1, 2] as const) {
        for (let seed = 1; seed <= 20; seed++) {
          for (const story of [true, false]) {
            const b = buildProblem(s.id, lv, seed * 7919, story, { name: 'Ember', tribe: 'emberback' })!;
            if (speakSteps(b.problem, true) === null) bad.push(`${s.id} steps L${lv}: ${b.problem.steps.join(' | ')}`);
            if (speakMath(b.problem) === null) bad.push(`${s.id} L${lv}: ${b.problem.text} | ${b.problem.big ?? ''} | ${b.problem.answer.kind === 'choice' ? b.problem.answer.options.join(' / ') : ''}`);
          }
        }
      }
    }
    const one = new Map(bad.map((b) => [b.split(' ')[0], b]));
    expect([...one.values()]).toEqual([]);
  });
});
