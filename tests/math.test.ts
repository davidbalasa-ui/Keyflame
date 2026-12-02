import { describe, expect, it } from 'vitest';
import { MATH_LEVELS, factById, factText, isRight, suggestedMathLevel } from '../src/game/math';

describe('math facts', () => {
  it('every answer is a whole number from 0 to 100', () => {
    for (const l of MATH_LEVELS) {
      expect(l.facts.length).toBeGreaterThan(10);
      for (const f of l.facts) {
        expect(Number.isInteger(f.answer)).toBe(true);
        expect(f.answer).toBeGreaterThanOrEqual(0);
        expect(f.answer).toBeLessThanOrEqual(100);
      }
    }
  });

  it('has no duplicate facts in a level, and ids find the same fact', () => {
    for (const l of MATH_LEVELS) {
      expect(new Set(l.facts.map((f) => f.id)).size).toBe(l.facts.length);
      for (const f of l.facts) expect(factById(f.id)).toEqual(f);
    }
  });

  it('keeps each level to its own kind of fact', () => {
    const lv = (id: string) => MATH_LEVELS.find((l) => l.id === id)!;
    expect(lv('add10').facts.every((f) => f.op === '+' && f.answer <= 10)).toBe(true);
    expect(lv('sub10').facts.every((f) => f.op === '-' && f.a <= 10)).toBe(true);
    expect(lv('add20').facts.every((f) => f.op === '+' && f.answer > 10 && f.answer <= 20)).toBe(true);
    expect(lv('sub20').facts.every((f) => f.op === '-' && f.a > 10 && f.a <= 20)).toBe(true);
    expect(lv('x6789').facts.every((f) => f.op === 'x' && ([6, 7, 8, 9].includes(f.a) || [6, 7, 8, 9].includes(f.b)))).toBe(true);
    expect(lv('div').facts.every((f) => f.op === '÷' && f.b !== 0 && f.a % f.b === 0)).toBe(true);
  });

  it('shows real signs and checks typed answers', () => {
    const f = factById('7x8')!;
    expect(factText(f)).toBe('7 × 8');
    expect(isRight(f, '56')).toBe(true);
    expect(isRight(f, '65')).toBe(false);
    expect(isRight(factById('3-3')!, '0')).toBe(true);
    expect(isRight(factById('3-3')!, '')).toBe(false);
  });

  it('suggests the first level not yet mostly done', () => {
    expect(suggestedMathLevel({}).id).toBe('add10');
    const log = Object.fromEntries(MATH_LEVELS[0].facts.map((f) => [f.id, { b: 1, d: '2026-12-02' }]));
    expect(suggestedMathLevel(log).id).toBe('sub10');
  });
});
