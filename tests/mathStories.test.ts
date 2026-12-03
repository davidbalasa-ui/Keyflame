import { describe, expect, it } from 'vitest';
import { SKILLS } from '../src/game/mathSkills/catalog';
import { answerText, checkTyped } from '../src/game/mathSkills/num';
import { STORIES, storyFor } from '../src/game/mathSkills/stories/index';
import { WORLDS } from '../src/game/mathSkills/stories/world';
import { isSafeText } from '../src/content/safety';
import type { TribeId } from '../src/game/dragons';

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const TRIBES = Object.keys(WORLDS) as TribeId[];

describe('dragon stories', () => {
  it('every math skill has a story', () => {
    const missing = SKILLS.filter((s) => !STORIES[s.id]).map((s) => s.id);
    expect(missing).toEqual([]);
    expect(Object.keys(STORIES).filter((id) => !SKILLS.some((s) => s.id === id))).toEqual([]);
  });

  for (const skill of SKILLS) {
    it(`${skill.id} story is sound, names the dragon and fits every tribe`, () => {
      for (const level of [0, 1, 2] as const) {
        for (let seed = 1; seed <= 60; seed++) {
          const tribe = TRIBES[seed % TRIBES.length];
          const p = storyFor(skill.id, seeded(seed * 104729 + level), level, { name: 'Sparkwing', tribe })!;
          const all = [p.text, p.big ?? '', ...p.steps].join(' ');
          expect(all, `${skill.id} L${level} #${seed}`).not.toMatch(/NaN|undefined|Infinity|null|\[object/);
          expect(p.text, skill.id).toMatch(/Sparkwing/);
          expect(isSafeText(all.replace(/[^a-zA-Z\s]/g, ' ')), `${skill.id}: ${all}`).toBe(true);
          const a = p.answer;
          if (a.kind === 'choice') {
            expect(a.options[a.correct]).toBeDefined();
            expect(new Set(a.options).size).toBe(a.options.length);
            continue;
          }
          const typed = answerText(a).replace(/[()\s]/g, '').replace(/−/g, '-').replace(/,(?=\d{3}\b)/g, '');
          expect(checkTyped(a, typed), `${skill.id}: ${typed}`).toBe(true);
          if (/-/.test(typed)) expect(a.keys ?? [], `${skill.id} needs a minus key`).toContain('-');
          if (/\./.test(typed)) expect(a.keys ?? [], `${skill.id} needs a point key`).toContain('.');
          if (/\//.test(typed)) expect(a.keys ?? [], `${skill.id} needs a fraction key`).toContain('/');
        }
      }
    });
  }

  it('the math in the story matches its answer, checked a second way', () => {
    let checked = 0;
    for (const id of Object.keys(STORIES)) {
      for (let seed = 1; seed <= 40; seed++) {
        const p = storyFor(id, seeded(seed), (seed % 3) as 0 | 1 | 2, { name: 'Sparkwing', tribe: 'tidefin' })!;
        if (!p.big || p.answer.kind !== 'num' || !/^[\d,.\s+−×÷()]+$/.test(p.big) || !/[+−×÷]/.test(p.big)) continue;
        const js = p.big.replace(/(\d),(\d{3})/g, '$1$2').replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/');
        const value = Function(`return (${js})`)() as number;
        expect(Math.abs(value - p.answer.value), `${id}: ${p.big}`).toBeLessThan(1e-9);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it('says "your dragon" before the first hatch', () => {
    expect(storyFor('g3-mult', seeded(3), 0, null)!.text).toMatch(/your dragon/);
  });
});
