// Grade 8 (pre-algebra) skills: exponent rules, scientific notation, roots, the Pythagorean theorem,
// slope, multi-step equations, systems, functions, volume, transformations.

import { choice, fracText, int, pick, plus, show, showP, simplify, term, tidy } from './num';
import type { MathSkill, Problem } from './types';

const signed = (value: number, steps: string[], text: string, big?: string, extra: Partial<Problem> = {}): Problem => ({ text, big, answer: { kind: 'num', value: tidy(value), keys: ['-'] }, steps, ...extra });
const nz = (r: () => number, lo: number, hi: number): number => {
  const n = int(r, lo, hi);
  return n === 0 ? hi : n;
};
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const sup = (n: number): string => (n < 0 ? '⁻' : '') + String(Math.abs(n)).split('').map((d) => SUP[Number(d)]).join('');
const TRIPLES: Array<[number, number, number]> = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [6, 8, 10], [9, 12, 15], [12, 16, 20], [20, 21, 29]];

export const GRADE8: MathSkill[] = [
  {
    id: 'g8-exp-rules', grade: '8', strand: 'Exponents and roots', title: 'Exponent rules', sample: 'x³ · x⁴',
    gen: (r) => {
      const [a, b] = [int(r, 2, 9), int(r, 2, 9)];
      const kind = pick(r, ['mult', 'div', 'pow'] as const);
      const v = kind === 'mult' ? a + b : kind === 'div' ? a - b : a * b;
      const big = kind === 'mult' ? `x${sup(a)} · x${sup(b)} = x^?` : kind === 'div' ? `x${sup(a)} ÷ x${sup(b)} = x^?` : `(x${sup(a)})${sup(b)} = x^?`;
      return signed(v, [kind === 'mult' ? 'Multiplying: add the exponents.' : kind === 'div' ? 'Dividing: take away the exponents.' : 'Power of a power: multiply the exponents.', show(v)], 'What is the missing exponent?', big);
    },
  },
  {
    id: 'g8-neg-exp', grade: '8', strand: 'Exponents and roots', title: 'Zero and negative exponents', sample: '2⁻³',
    gen: (r) => {
      const b = int(r, 2, 5);
      const e = int(r, -3, 0);
      if (e === 0) return { text: 'Work it out.', big: `${b}${sup(0)}`, answer: { kind: 'num', value: 1 }, steps: ['Anything (not 0) to the power 0 is 1.', '1'] };
      return { text: 'Work it out. Type a fraction, like 1/8.', big: `${b}${sup(e)}`, answer: { kind: 'frac', n: 1, d: b ** -e, keys: ['/'] }, steps: [`A negative exponent means 1 over: 1/${b}${e === -1 ? '' : sup(-e)}.`, `1/${b ** -e}`] };
    },
  },
  {
    id: 'g8-sci', grade: '8', strand: 'Exponents and roots', title: 'Scientific notation', sample: '4.2 × 10⁵',
    gen: (r) => {
      const m = int(r, 11, 99) / 10;
      const e = pick(r, [-4, -3, -2, 3, 4, 5, 6, 7]);
      const n = tidy(m * 10 ** e);
      const plain = e > 0 ? Math.round(n).toLocaleString('en-US') : n.toFixed(-e + 1);
      const right = `${show(m)} × 10${sup(e)}`;
      return { text: 'Which is this number in scientific notation?', big: plain, answer: choice(r, right, [`${show(m)} × 10${sup(-e)}`, `${show(m)} × 10${sup(e + 1)}`, `${show(m * 10)} × 10${sup(e - 1)}`]), steps: [`Move the point so one digit (not 0) is in front: ${show(m)}.`, `It moved ${Math.abs(e)} places ${e > 0 ? 'left, so the power is positive' : 'right, so the power is negative'}.`, right] };
    },
  },
  {
    id: 'g8-roots', grade: '8', strand: 'Exponents and roots', title: 'Square and cube roots', sample: '√144',
    gen: (r) => {
      if (r() < 0.6) {
        const n = int(r, 1, 20);
        return { text: 'Work it out.', big: `√${n * n}`, answer: { kind: 'num', value: n }, steps: [`What times itself makes ${n * n}?`, `${n} × ${n} = ${n * n}`, `${n}`] };
      }
      const n = int(r, 1, 10);
      return { text: 'Work it out.', big: `∛${n ** 3}`, answer: { kind: 'num', value: n }, steps: [`What times itself 3 times makes ${n ** 3}?`, `${n}`] };
    },
  },
  {
    id: 'g8-rational', grade: '8', strand: 'Exponents and roots', title: 'Rational or irrational', sample: '√2?',
    gen: (r) => {
      const items: Array<[string, boolean, string]> = [
        [`√${pick(r, [2, 3, 5, 7, 10, 11])}`, false, 'Not a perfect square, so its decimal never ends or repeats.'],
        [`√${pick(r, [4, 9, 16, 25, 36, 49])}`, true, 'A perfect square: the root is a whole number.'],
        ['π', false, 'π never ends or repeats.'],
        [`${int(r, 1, 9)}/${int(r, 2, 9)}`, true, 'Any fraction of whole numbers is rational.'],
        [`0.${int(r, 1, 9)}${int(r, 1, 9)}`, true, 'An ending decimal is rational.'],
        [`−${int(r, 2, 50)}`, true, 'Integers are rational.'],
      ];
      const [big, rat, why] = pick(r, items);
      return { text: 'Is this number rational or irrational?', big, answer: choice(r, rat ? 'Rational' : 'Irrational', ['Rational', 'Irrational']), steps: [why, rat ? 'Rational' : 'Irrational'] };
    },
  },
  {
    id: 'g8-pythag', grade: '8', strand: 'Geometry', title: 'Pythagorean theorem', sample: 'a² + b² = c²',
    gen: (r, lv) => {
      const [a, b, c] = pick(r, TRIPLES);
      if (lv === 0 || r() < 0.5) return { text: 'How long is the longest side (hypotenuse)?', visual: { kind: 'rightTri', a: String(a), b: String(b), c: '?' }, answer: { kind: 'num', value: c }, steps: [`c² = ${a}² + ${b}² = ${a * a} + ${b * b} = ${c * c}.`, `c = √${c * c} = ${c}`] };
      return { text: 'How long is the missing side?', visual: { kind: 'rightTri', a: String(a), b: '?', c: String(c) }, answer: { kind: 'num', value: b }, steps: [`b² = ${c}² − ${a}² = ${c * c} − ${a * a} = ${b * b}.`, `b = √${b * b} = ${b}`] };
    },
  },
  {
    id: 'g8-slope', grade: '8', strand: 'Functions', title: 'Slope from two points', sample: '(1, 2) and (3, 8)',
    gen: (r) => {
      const [x1, y1] = [int(r, -6, 6), int(r, -6, 6)];
      let x2 = int(r, -6, 6);
      if (x2 === x1) x2 = x1 + 2;
      const y2 = int(r, -6, 6);
      const [n, d] = simplify(y2 - y1, x2 - x1);
      return { text: 'What is the slope of the line through these points? Simplest form, like −3/2.', big: `(${show(x1)}, ${show(y1)}) and (${show(x2)}, ${show(y2)})`, answer: { kind: 'frac', n, d, simplest: true, keys: ['-', '/'] }, steps: [`Slope = rise ÷ run = (${show(y2)} − ${showP(y1)}) ÷ (${show(x2)} − ${showP(x1)}).`, `${show(y2 - y1)}/${show(x2 - x1)} = ${fracText(n, d)}`] };
    },
  },
  {
    id: 'g8-multistep', grade: '8', strand: 'Equations', title: 'Variables on both sides', sample: '5x − 3 = 2x + 9',
    gen: (r) => {
      const x = nz(r, -10, 10);
      const a = int(r, 2, 9);
      let c = int(r, 1, 9);
      if (c === a) c = a + 1;
      const b = nz(r, -15, 15);
      const d = a * x + b - c * x;
      return signed(x, [`Move x terms to one side: ${a}x − ${term(c)} = ${term(a - c)}.`, `Move numbers: ${show(d)} − ${showS(b)} = ${show(d - b)}.`, `x = ${show(d - b)} ÷ ${showP(a - c)} = ${show(x)}`], 'Solve for x.', `${a}x${plus(b)} = ${term(c)}${plus(d)}`);
    },
  },
  {
    id: 'g8-system', grade: '8', strand: 'Equations', title: 'Systems of equations', sample: 'x + y = 7, x − y = 1',
    gen: (r, lv) => {
      const [x, y] = [int(r, -6, 9), int(r, -6, 9)];
      const a = lv ? int(r, 1, 4) : 1;
      const b = lv === 2 ? int(r, 2, 4) : 1;
      return { text: 'Solve. Type x, then y, split by a comma (3,4).', big: `${a === 1 ? '' : a}x + ${b === 1 ? '' : b}y = ${show(a * x + b * y)}\nx − y = ${show(x - y)}`, answer: { kind: 'pair', a: x, b: y, keys: ['-'] }, steps: [`From the second: x = y ${x - y < 0 ? '−' : '+'} ${Math.abs(x - y)}.`, `Put it into the first and solve for y = ${show(y)}.`, `Then x = ${show(x)}: (${show(x)}, ${show(y)})`] };
    },
  },
  {
    id: 'g8-func', grade: '8', strand: 'Functions', title: 'Evaluate functions', sample: 'f(x) = 2x − 3, f(5)',
    gen: (r) => {
      const [m, b, x] = [nz(r, -6, 6), int(r, -10, 10), int(r, -6, 6)];
      return signed(m * x + b, [`Put ${show(x)} in for x.`, `${show(m)} × ${showP(x)}${plus(b)} = ${show(m * x + b)}`], `f(x) = ${term(m)}${plus(b)}. What is f(${show(x)})?`);
    },
  },
  {
    id: 'g8-linear', grade: '8', strand: 'Functions', title: 'Slope and y-intercept', sample: 'y = 3x − 2',
    gen: (r) => {
      const [m, b] = [nz(r, -9, 9), int(r, -12, 12)];
      const ask = r() < 0.5 ? 'slope' : 'y-intercept';
      return signed(ask === 'slope' ? m : b, ['In y = mx + b, m is the slope and b is the y-intercept.', show(ask === 'slope' ? m : b)], `What is the ${ask}?`, `y = ${term(m)}${plus(b)}`);
    },
  },
  {
    id: 'g8-volume', grade: '8', strand: 'Geometry', title: 'Volume of cylinders, cones, spheres', sample: 'π r² h',
    gen: (r) => {
      const rad = int(r, 1, 6);
      const h = int(r, 2, 10);
      const kind = pick(r, ['cylinder', 'cone', 'sphere'] as const);
      // Work in whole hundredths so a 5 in the hundredths place always rounds up.
      const hundredths = kind === 'cylinder' ? 314 * rad * rad * h : kind === 'cone' ? (314 * rad * rad * h) / 3 : (4 * 314 * rad ** 3) / 3;
      const rounded = Math.round(hundredths / 10) / 10;
      const exact = Number.isInteger(hundredths);
      const v = Math.round(hundredths * 10) / 1000;
      const desc = kind === 'sphere' ? `a sphere with radius ${rad}` : `a ${kind} with radius ${rad} and height ${h}`;
      return { text: `Use 3.14 for π. What is the volume of ${desc}? Round to the nearest tenth.`, answer: { kind: 'num', value: rounded, keys: ['.'] }, steps: [kind === 'cylinder' ? 'V = π r² h' : kind === 'cone' ? 'V = ⅓ π r² h' : 'V = ⁴⁄₃ π r³', `${show(v)}${exact ? '' : '…'} rounds to ${show(rounded)}`] };
    },
  },
  {
    id: 'g8-transform', grade: '8', strand: 'Geometry', title: 'Moves on the grid', sample: 'reflect (3, −2)',
    gen: (r) => {
      const [x, y] = [nz(r, -8, 8), nz(r, -8, 8)];
      const kind = pick(r, ['x-axis', 'y-axis', 'translate', 'rotate'] as const);
      const [dx, dy] = [nz(r, -5, 5), nz(r, -5, 5)];
      const [nx, ny] = kind === 'x-axis' ? [x, -y] : kind === 'y-axis' ? [-x, y] : kind === 'translate' ? [x + dx, y + dy] : [-y, x];
      const what = kind === 'translate' ? `slide it ${Math.abs(dx)} ${dx < 0 ? 'left' : 'right'} and ${Math.abs(dy)} ${dy < 0 ? 'down' : 'up'}` : kind === 'rotate' ? 'turn it 90° counterclockwise around (0, 0)' : `reflect it over the ${kind}`;
      const rule = kind === 'x-axis' ? '(x, y) → (x, −y)' : kind === 'y-axis' ? '(x, y) → (−x, y)' : kind === 'rotate' ? '(x, y) → (−y, x)' : `(x, y) → (x ${dx < 0 ? '−' : '+'} ${Math.abs(dx)}, y ${dy < 0 ? '−' : '+'} ${Math.abs(dy)})`;
      return { text: `A point is at (${show(x)}, ${show(y)}). Where is it after you ${what}? Type x,y.`, answer: { kind: 'pair', a: nx, b: ny, keys: ['-'] }, steps: [rule, `(${show(nx)}, ${show(ny)})`] };
    },
  },
];

function showS(n: number): string {
  return n < 0 ? `(${show(n)})` : show(n);
}
