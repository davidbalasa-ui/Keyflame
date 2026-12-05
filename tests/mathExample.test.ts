import { describe, expect, it } from 'vitest';
import { EXAMPLE_FIRST, exampleFirst, stepsShown } from '../src/game/mathExample';
import { SKILLS } from '../src/game/mathSkills/catalog';

describe('See an example', () => {
  it('opens a skill with an example only on the first visit, grades 2 to 5', () => {
    expect(exampleFirst('2', 0)).toBe(true);
    expect(exampleFirst('5', 0)).toBe(true);
    expect(exampleFirst('3', 1)).toBe(false);
    expect(exampleFirst('6', 0)).toBe(false);
    expect(exampleFirst('alg1', 0)).toBe(false);
    expect(EXAMPLE_FIRST).toEqual(['2', '3', '4', '5']);
  });

  it('shows the first step at once, then one more per tap, never past the end', () => {
    expect(stepsShown(3, 0)).toBe(1);
    expect(stepsShown(3, 1)).toBe(2);
    expect(stepsShown(3, 2)).toBe(3);
    expect(stepsShown(3, 9)).toBe(3);
    expect(stepsShown(0, 0)).toBe(0);
  });

  it('every skill gives a worked example with at least two steps at every level', () => {
    let seed = 7;
    const rand = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const short: string[] = [];
    for (const s of SKILLS)
      for (const lv of [0, 1, 2] as const)
        for (let i = 0; i < 25; i++) {
          const p = s.gen(rand, lv);
          if (p.steps.length < 2 || p.steps.some((t) => !t.trim())) short.push(`${s.id} L${lv}: ${p.steps.join(' / ')}`);
        }
    expect(short).toEqual([]);
  });
});
