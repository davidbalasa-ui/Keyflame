// Spark facts: the first part of Keyflame Math. Adding, taking away, times and sharing facts,
// in levels a rider picks freely (older kids skip straight to times tables).

import type { DrillLog } from './drill';
import { levelStats } from './drill';

export type Op = '+' | '-' | 'x' | '÷';

export interface MathFact {
  id: string;
  a: number;
  b: number;
  op: Op;
  answer: number;
}

export interface MathLevel {
  id: string;
  label: string;
  /** Short tag shown on the level button. */
  sample: string;
  facts: MathFact[];
}

const fact = (a: number, op: Op, b: number): MathFact => {
  const answer = op === '+' ? a + b : op === '-' ? a - b : op === 'x' ? a * b : a / b;
  return { id: `${a}${op}${b}`, a, b, op, answer };
};

const range = (lo: number, hi: number): number[] => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

function adds(max: number, min = 0): MathFact[] {
  const out: MathFact[] = [];
  for (const a of range(0, max)) for (const b of range(0, max - a)) if (a + b >= min && a + b <= max && !(a === 0 && b === 0)) out.push(fact(a, '+', b));
  return out;
}

function takes(max: number, min = 0): MathFact[] {
  const out: MathFact[] = [];
  for (const a of range(min, max)) for (const b of range(0, a)) if (a > 0) out.push(fact(a, '-', b));
  return out;
}

function times(tables: number[]): MathFact[] {
  const out: MathFact[] = [];
  for (const t of tables) for (const n of range(0, 10)) {
    out.push(fact(t, 'x', n));
    if (n !== t) out.push(fact(n, 'x', t));
  }
  return dedupe(out);
}

function shares(tables: number[]): MathFact[] {
  const out: MathFact[] = [];
  for (const t of tables) for (const n of range(1, 10)) out.push(fact(t * n, '÷', t));
  return dedupe(out);
}

function dedupe(list: MathFact[]): MathFact[] {
  const seen = new Set<string>();
  return list.filter((f) => (seen.has(f.id) ? false : (seen.add(f.id), true)));
}

export const MATH_LEVELS: MathLevel[] = [
  { id: 'add10', label: 'Add to 10', sample: '3 + 4', facts: adds(10) },
  { id: 'sub10', label: 'Take away to 10', sample: '9 − 5', facts: takes(10, 1) },
  { id: 'add20', label: 'Add to 20', sample: '8 + 7', facts: adds(20, 11).filter((f) => f.a <= 10 && f.b <= 10) },
  { id: 'sub20', label: 'Take away to 20', sample: '15 − 8', facts: takes(20, 11).filter((f) => f.b <= 10 && f.answer <= 10) },
  { id: 'x2510', label: 'Times 2, 5, 10', sample: '5 × 6', facts: times([2, 5, 10]) },
  { id: 'x34', label: 'Times 3 and 4', sample: '4 × 7', facts: times([3, 4]) },
  { id: 'x6789', label: 'Times 6 to 9', sample: '7 × 8', facts: times([6, 7, 8, 9]) },
  { id: 'div', label: 'Sharing', sample: '24 ÷ 6', facts: shares([2, 3, 4, 5, 6, 7, 8, 9, 10]) },
];

export const mathLevel = (id: string): MathLevel => MATH_LEVELS.find((l) => l.id === id) ?? MATH_LEVELS[0];

export function factById(id: string): MathFact | null {
  for (const l of MATH_LEVELS) for (const f of l.facts) if (f.id === id) return f;
  return null;
}

/** How the fact is shown, with real minus, times and share signs. */
export function factText(f: MathFact): string {
  const sign = f.op === '-' ? '−' : f.op === 'x' ? '×' : f.op;
  return `${f.a} ${sign} ${f.b}`;
}

export function levelProgress(log: DrillLog, level: MathLevel): { seen: number; known: number } {
  return levelStats(log, level.facts.map((f) => f.id));
}

/** The level to suggest: the first one not yet mostly known. */
export function suggestedMathLevel(log: DrillLog): MathLevel {
  return MATH_LEVELS.find((l) => levelProgress(log, l).seen < 0.8) ?? MATH_LEVELS[MATH_LEVELS.length - 1];
}

/** True when typed digits are the answer. */
export const isRight = (f: MathFact, typed: string): boolean => typed !== '' && Number(typed) === f.answer;
