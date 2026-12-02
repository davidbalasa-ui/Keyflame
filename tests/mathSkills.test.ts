import { describe, expect, it } from 'vitest';
import { GRADES, SKILLS, skillById, skillsIn } from '../src/game/mathSkills/catalog';
import { answerText, checkTyped, parseTyped } from '../src/game/mathSkills/num';
import { isSafeText } from '../src/content/safety';
import { CHALLENGE, MASTERED, levelFor, newRecord, nextScore, noteSkillAnswer } from '../src/game/smartScore';

/** A seeded random so every run checks the same problems. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const RUNS = 150;

describe('math skill catalog', () => {
  it('has unique ids and a good spread in every grade', () => {
    expect(new Set(SKILLS.map((s) => s.id)).size).toBe(SKILLS.length);
    for (const g of GRADES) expect(skillsIn(g.id).length, g.label).toBeGreaterThanOrEqual(10);
    expect(SKILLS.length).toBeGreaterThanOrEqual(110);
    expect(skillById('g4-mult-2d')?.title).toBe('Multiply 2 digits by 2 digits');
  });

  for (const skill of SKILLS) {
    it(`${skill.id} makes sound problems at every level`, () => {
      for (const level of [0, 1, 2] as const) {
        for (let seed = 1; seed <= RUNS; seed++) {
          const p = skill.gen(seeded(seed * 7919 + level), level);
          const all = [p.text, p.big ?? '', ...p.steps].join(' ');
          expect(all, `${skill.id} L${level} #${seed}`).not.toMatch(/NaN|undefined|Infinity|null|\[object/);
          expect(p.text.length).toBeGreaterThan(3);
          expect(p.steps.length).toBeGreaterThan(0);
          expect(isSafeText(all.replace(/[^a-zA-Z\s]/g, ' ')), `${skill.id}: ${all}`).toBe(true);
          const a = p.answer;
          if (a.kind === 'choice') {
            expect(a.options.length).toBeGreaterThanOrEqual(2);
            expect(new Set(a.options).size).toBe(a.options.length);
            expect(a.correct).toBeGreaterThanOrEqual(0);
            expect(a.options[a.correct]).toBeDefined();
            continue;
          }
          if (a.kind === 'num') expect(Number.isFinite(a.value)).toBe(true);
          if (a.kind === 'frac') expect(a.d).not.toBe(0);
          if (a.kind === 'pair') expect(Number.isFinite(a.a) && Number.isFinite(a.b)).toBe(true);
          // The answer as shown can be typed back and counts as right.
          const typed = answerText(a).replace(/[()\s]/g, '').replace(/−/g, '-').replace(/,(?=\d{3}\b)/g, '');
          expect(checkTyped(a, typed), `${skill.id} L${level}: ${typed} for ${p.big ?? p.text}`).toBe(true);
          // The keys the pad needs are on it.
          if (/-/.test(typed)) expect(a.keys ?? [], `${skill.id} needs a minus key`).toContain('-');
          if (/\./.test(typed)) expect(a.keys ?? [], `${skill.id} needs a point key`).toContain('.');
          if (/\//.test(typed)) expect(a.keys ?? [], `${skill.id} needs a fraction key`).toContain('/');
        }
      }
    });
  }

  it('gets plain arithmetic right, checked a second way', () => {
    let checked = 0;
    for (const skill of SKILLS) {
      for (let seed = 1; seed <= 60; seed++) {
        const p = skill.gen(seeded(seed), (seed % 3) as 0 | 1 | 2);
        if (!p.big || p.answer.kind !== 'num' || !/^(Add|Take away|Multiply|Divide|Work it out)\.$/.test(p.text)) continue;
        if (!/^[\d,.\s+−×÷()]+$/.test(p.big)) continue;
        const js = p.big.replace(/(\d),(\d{3})/g, '$1$2').replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/');
        const value = Function(`return (${js})`)() as number;
        expect(Math.abs(value - p.answer.value), `${skill.id}: ${p.big}`).toBeLessThan(1e-9);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(300);
  });
});

describe('typed answers', () => {
  it('reads whole numbers, decimals, fractions and pairs', () => {
    expect(parseTyped('42')).toEqual([{ n: 42, d: 1 }]);
    expect(parseTyped('-3/4')).toEqual([{ n: -3, d: 4 }]);
    expect(parseTyped('2.5')).toEqual([{ n: 2.5, d: 1 }]);
    expect(parseTyped('3,-4')).toEqual([{ n: 3, d: 1 }, { n: -4, d: 1 }]);
    expect(parseTyped('3/0')).toBeNull();
    expect(parseTyped('')).toBeNull();
    expect(parseTyped('1.5/2')).toBeNull();
  });

  it('accepts equal values but asks for lowest terms when the skill does', () => {
    expect(checkTyped({ kind: 'num', value: 0.5 }, '1/2')).toBe(true);
    expect(checkTyped({ kind: 'frac', n: 3, d: 4 }, '6/8')).toBe(true);
    expect(checkTyped({ kind: 'frac', n: 3, d: 4, simplest: true }, '6/8')).toBe(false);
    expect(checkTyped({ kind: 'frac', n: 3, d: 4, simplest: true }, '3/4')).toBe(true);
    expect(checkTyped({ kind: 'frac', n: 4, d: 2, simplest: true }, '2')).toBe(true);
    expect(checkTyped({ kind: 'pair', a: 7, b: 5 }, '7,5')).toBe(true);
    expect(checkTyped({ kind: 'pair', a: 7, b: 5 }, '5,7')).toBe(false);
  });
});

describe('SmartScore', () => {
  it('climbs with right answers, drops with wrong ones, and stays between 0 and 100', () => {
    let s = 0;
    let steps = 0;
    while (s < MASTERED) {
      s = nextScore(s, true);
      steps++;
    }
    expect(steps).toBeGreaterThanOrEqual(15);
    expect(steps).toBeLessThanOrEqual(25);
    expect(nextScore(95, false)).toBeLessThan(CHALLENGE);
    expect(nextScore(2, false)).toBe(0);
    expect(nextScore(99, true)).toBe(100);
  });

  it('hands out harder problems as the score rises', () => {
    expect(levelFor(0)).toBe(0);
    expect(levelFor(60)).toBe(1);
    expect(levelFor(92)).toBe(2);
  });

  it('keeps the best score and the day it was mastered', () => {
    const rec = newRecord();
    for (let i = 0; i < 30; i++) noteSkillAnswer(rec, true, '2026-12-02');
    expect(rec.mastered).toBe('2026-12-02');
    noteSkillAnswer(rec, false, '2026-12-03');
    expect(rec.s).toBeLessThan(100);
    expect(rec.best).toBe(100);
    expect(rec.mastered).toBe('2026-12-02');
  });
});
