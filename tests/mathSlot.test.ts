import { describe, expect, it } from 'vitest';
import { SKILLS } from '../src/game/mathSkills/catalog';
import { answerText } from '../src/game/mathSkills/num';
import { slotInBig, slotInVisual } from '../src/game/mathSkills/slot';
import { storyFor } from '../src/game/mathSkills/stories';
import type { Problem } from '../src/game/mathSkills/types';
import { visualSvg } from '../src/ui/mathVisual';

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/** The number a line of arithmetic makes, or null when it is not plain arithmetic. */
function value(line: string): number | null {
  let s = line.replace(/(\d),(?=\d{3})/g, '$1').replace(/−/g, '-').replace(/×/g, '*').replace(/÷ (\d+)\/(\d+)/g, '/ ($1/$2)').replace(/÷/g, '/').replace(/% of/g, '/100*');
  s = s.replace(/⁻/g, 'm').replace(new RegExp(`m?[${SUP}]+`, 'g'), (e) => `**(${[...e].map((c) => (c === 'm' ? '-' : SUP.indexOf(c))).join('')})`);
  s = s.replace(/√(\d+)/g, 'Math.sqrt($1)').replace(/∛(\d+)/g, 'Math.cbrt($1)').replace(/\|([^|]+)\|/g, 'Math.abs($1)').replace(/^(\d+) (\d+\/\d+)$/, '$1+$2');
  s = s.replace(/^-(\d+)\*\*/, '-1*$1**').replace(/(^|[^\w)])(-\d+)\*\*/g, '$1($2)**');
  if (/[a-z]/i.test(s.replace(/Math\.(sqrt|cbrt|abs)/g, ''))) return null;
  return Function(`return ${s}`)() as number;
}
const answerValue = (p: Problem): number | null => (p.answer.kind === 'num' ? p.answer.value : p.answer.kind === 'frac' ? p.answer.n / p.answer.d : null);

const every = (check: (p: Problem, id: string) => void): void => {
  for (const s of SKILLS)
    for (let i = 0; i < 90; i++) {
      const lv = (i % 3) as 0 | 1 | 2;
      check(s.gen(Math.random, lv), s.id);
      const story = storyFor(s.id, Math.random, lv, i % 2 ? { name: 'Cinder', tribe: 'emberback' } : null);
      if (story) check(story, `${s.id} story`);
    }
};

describe('the answer lands inside its question', () => {
  it('a sum finished with "= ?" is true, and ≈ is only for rounding', () => {
    let sums = 0;
    every((p, id) => {
      const s = slotInBig(p);
      if (!s?.before.endsWith(' = ') || /[☐?]/.test(p.big!) || s.before.includes('x = ') || /when x =/.test(p.text)) return;
      const v = value(s.before.slice(0, -3));
      expect(v, `${id}: ${s.before}`).not.toBeNull();
      expect(v, `${id}: ${s.before}${answerText(p.answer)}`).toBeCloseTo(answerValue(p)!, 6);
      sums++;
    });
    expect(sums).toBeGreaterThan(1500);
  });

  it('a line keeps its words, and the gap never shows the answer', () => {
    every((p, id) => {
      const s = slotInBig(p);
      if (s && /[☐?]/.test(p.big!)) expect(s.before.length + s.after.length, id).toBe(p.big!.length - 1);
    });
  });

  it('a picture that takes the answer draws exactly one gap, and never the answer', () => {
    const kinds = new Set<string>();
    every((p, id) => {
      const slot = slotInVisual(p);
      if (!p.visual) return;
      const svg = visualSvg(p.visual, slot);
      expect(svg, id).not.toMatch(/undefined|NaN/);
      expect(svg.match(/vis-slot/g)?.length ?? 0, `${id} ${p.visual.kind}`).toBe(slot ? 1 : 0);
      if (slot) kinds.add(p.visual.kind);
    });
    expect([...kinds].sort()).toEqual(['angle', 'circle', 'fracBar', 'grid', 'hoard', 'logRect', 'numberLine', 'parallel', 'prism', 'rect', 'rightTri', 'triangle']);
  });

  it('a nest with one side to find does not label that side', () => {
    every((p, id) => {
      if (p.visual?.kind !== 'logRect' || !/How long is the other side/.test(p.text)) return;
      expect(slotInVisual(p), id).toBe('side');
      if (p.visual.w !== p.visual.h) expect(visualSvg(p.visual, 'side'), id).not.toContain(`>${p.visual.w} m<`);
    });
  });
});
