import { describe, expect, it } from 'vitest';
import { ASKS } from '../src/game/mathSkills/asks';
import { SKILLS } from '../src/game/mathSkills/catalog';

describe('What is this asking? (the i button)', () => {
  it('has a line and an example for every skill, and none left over', () => {
    expect(Object.keys(ASKS).sort()).toEqual(SKILLS.map((s) => s.id).sort());
    for (const [id, a] of Object.entries(ASKS)) {
      expect(a.what.length, id).toBeGreaterThan(15);
      expect(a.what.length, id).toBeLessThanOrEqual(150);
      expect(a.like.length, id).toBeLessThanOrEqual(70);
    }
  });

  it('plain sums in the examples are right', () => {
    let checked = 0;
    for (const [id, a] of Object.entries(ASKS)) {
      const m = /^([\d., ()+−×÷-]+) = ([\d.,−]+)$/.exec(a.like);
      if (!m) continue;
      const js = (t: string): string => t.replace(/,/g, '').replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/');
      expect(Function(`return ${js(m[1])}`)(), id).toBeCloseTo(Number(js(m[2])), 6);
      checked++;
    }
    expect(checked).toBeGreaterThanOrEqual(20);
  });
});
