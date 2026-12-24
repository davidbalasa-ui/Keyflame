// Where a typed answer goes inside its own question: "5 × 3 = ?", "2/4 = ?/8", or the ? in a picture.
// The kid's number lands there as they type, so the answer finishes the math instead of sitting beside it.

import type { Problem, Visual } from './types';

/** The math line with a gap for the answer: what comes before it and after it. */
export interface BigSlot {
  before: string;
  after: string;
}

export function slotInBig(p: Problem): BigSlot | null {
  const big = p.big;
  if (!big) return null;
  // The line has its own gap already: a box, or a question mark.
  const gap = /[☐?]/.exec(big);
  if (gap) return { before: big.slice(0, gap.index), after: big.slice(gap.index + 1) };
  if (p.answer.kind === 'choice' || big.includes('\n')) return null;
  if (/^Solve for x|^Solve\. Type both/.test(p.text)) return { before: `${big}\nx = `, after: '' };
  // Lists, points and equations are something to read, not something to finish.
  if (/=|, | {2}|and/.test(big)) return null;
  if (/round/i.test(p.text)) return /^[\d.,]+$/.test(big) ? { before: `${big} ≈ `, after: '' } : null;
  if (/when x =/.test(p.text)) return { before: `${big} = `, after: '' };
  if (/[a-z]/i.test(big.replace(/% of/, ''))) return null;
  // A sum, a power, a root, or a number to write another way.
  const math = /[+−×÷/√|%⁰¹²³⁴⁵⁶⁷⁸⁹⁻]/.test(big);
  return math || /\bwrite\b/i.test(p.text) ? { before: `${big} = `, after: '' } : null;
}

/**
 * Where the picture takes the answer (mathVisual draws the ? there): on a side whose length is
 * asked, or at the spot itself (the angle, the dot, inside the shape). Null when it has no natural spot.
 */
export type VisualSlot = 'side' | 'spot';

export function slotInVisual(p: Problem): VisualSlot | null {
  const v: Visual | undefined = p.visual;
  if (!v) return null;
  if (p.answer.kind === 'choice') return v.kind === 'angle' ? 'spot' : null;
  if (v.kind === 'grid') return p.answer.kind === 'pair' && v.points.length === 1 ? 'spot' : null;
  if (p.answer.kind === 'pair') return null;
  const area = /\barea\b|how many square/i.test(p.text);
  switch (v.kind) {
    case 'parallel':
      return 'spot';
    case 'rightTri':
      return [v.a, v.b, v.c].includes('?') ? 'side' : null;
    case 'numberLine':
      return v.mark === undefined ? null : 'spot';
    case 'fracBar':
      return p.answer.kind === 'frac' ? 'spot' : null;
    case 'logRect':
      return area ? 'spot' : v.hideW ? 'side' : null;
    case 'rect':
    case 'circle':
    case 'triangle':
      return area ? 'spot' : null;
    case 'prism':
      return /volume|fit inside/i.test(p.text) ? 'spot' : null;
    case 'hoard':
      return p.answer.kind === 'num' && v.b !== undefined && p.answer.value === (v.op === '−' ? v.a - v.b : v.a + v.b) ? 'spot' : null;
    default:
      return null;
  }
}
