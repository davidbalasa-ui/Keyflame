// Grade 7 skills: integer operations, rational numbers, proportions, percent change, expressions, two-step equations and inequalities, circles, angles, probability.

import { choice, fracText, int, pick, plus, show, showP, simplify, term, tidy } from './num';
import type { MathSkill, Problem } from './types';

const signed = (value: number, steps: string[], text: string, big?: string, extra: Partial<Problem> = {}): Problem => ({ text, big, answer: { kind: 'num', value: tidy(value), keys: ['-'] }, steps, ...extra });
const nz = (r: () => number, lo: number, hi: number): number => {
  const n = int(r, lo, hi);
  return n === 0 ? hi : n;
};

export const GRADE7: MathSkill[] = [
  {
    id: 'g7-int-add', grade: '7', strand: 'Integers', title: 'Add and subtract integers', sample: '−8 + 5',
    gen: (r, lv) => {
      const m = lv ? 50 : 15;
      let [a, b] = [nz(r, -m, m), nz(r, -m, m)];
      // Two positives would be plain adding: one of them goes below zero.
      if (a > 0 && b > 0) (a + b) % 2 ? (a = -a) : (b = -b);
      const plus = r() < 0.5;
      const v = plus ? a + b : a - b;
      return signed(v, [plus ? 'Same signs: add and keep the sign. Different signs: take away and keep the sign of the bigger one.' : `Subtracting is adding the opposite: ${show(a)} + ${showP(-b)}.`, show(v)], 'Work it out.', `${show(a)} ${plus ? '+' : '−'} ${showP(b)}`);
    },
  },
  {
    id: 'g7-int-mult', grade: '7', strand: 'Integers', title: 'Multiply and divide integers', sample: '−6 × −7',
    gen: (r) => {
      let [a, b] = [nz(r, -12, 12), nz(r, -12, 12)];
      if (a > 0 && b > 0) (a + b) % 2 ? (a = -a) : (b = -b);
      if (r() < 0.5) return signed(a * b, ['Same signs give a positive answer; different signs give a negative.', show(a * b)], 'Multiply.', `${show(a)} × ${showP(b)}`);
      return signed(a, ['Same signs give a positive answer; different signs give a negative.', show(a)], 'Divide.', `${show(a * b)} ÷ ${showP(b)}`);
    },
  },
  {
    id: 'g7-rational', grade: '7', strand: 'Integers', title: 'Add and subtract rational numbers', sample: '−2.5 + 4.75',
    gen: (r, lv) => {
      if (lv === 2) {
        const [d1, d2] = [pick(r, [2, 3, 4, 6]), pick(r, [2, 3, 4, 6])];
        const [a, b] = [nz(r, -9, 9), nz(r, -9, 9)];
        const [n, d] = simplify(a * d2 + b * d1, d1 * d2);
        return { text: 'Add. Simplest form, like −5/6.', big: `${fracText(a, d1)} + ${b < 0 ? `(${fracText(b, d2)})` : fracText(b, d2)}`, answer: { kind: 'frac', n, d, simplest: true, keys: ['-', '/'] }, steps: [`Common bottom number: ${d1 * d2}.`, `${fracText(a * d2, d1 * d2)} + ${b < 0 ? `(${fracText(b * d1, d1 * d2)})` : fracText(b * d1, d1 * d2)}`, fracText(n, d)] };
      }
      const a = nz(r, -99, 99) / 4;
      const b = nz(r, -99, 99) / 4;
      return { text: 'Work it out.', big: `${show(a)} + ${showP(b)}`, answer: { kind: 'num', value: tidy(a + b), keys: ['-', '.'] }, steps: ['Line up the decimal points and use the integer sign rules.', show(tidy(a + b))] };
    },
  },
  {
    id: 'g7-proportion', grade: '7', strand: 'Ratios and percents', title: 'Proportions', sample: '3/5 = x/40',
    gen: (r) => {
      const [a, b] = [int(r, 1, 12), int(r, 2, 12)];
      const k = int(r, 2, 9);
      return { text: 'Solve for x.', big: `${a}/${b} = x/${b * k}`, answer: { kind: 'num', value: a * k }, steps: [`${b} × ${k} = ${b * k}, so multiply the top by ${k} too.`, `x = ${a * k}`] };
    },
  },
  {
    id: 'g7-const', grade: '7', strand: 'Ratios and percents', title: 'Constant of proportionality', sample: 'y = kx',
    gen: (r) => {
      const k = pick(r, [2, 3, 4, 5, 1.5, 2.5, 0.5]);
      const xs = [int(r, 1, 3), int(r, 4, 6), int(r, 7, 10)].map((x) => (k % 1 ? x * 2 : x));
      return { text: 'y is proportional to x. What is k in y = kx?', big: xs.map((x) => `(${x}, ${show(tidy(k * x))})`).join('  '), answer: { kind: 'num', value: k, keys: ['.'] }, steps: ['k = y ÷ x for any pair.', `${show(tidy(k * xs[0]))} ÷ ${xs[0]} = ${show(k)}`] };
    },
  },
  {
    id: 'g7-pct-change', grade: '7', strand: 'Ratios and percents', title: 'Percent increase and decrease', sample: '80 up 25%',
    gen: (r) => {
      const base = pick(r, [20, 40, 50, 60, 80, 120, 150, 200, 400]);
      const p = pick(r, [10, 20, 25, 50, 75]);
      const up = r() < 0.5;
      const v = up ? base * (1 + p / 100) : base * (1 - p / 100);
      return { text: up ? `A dragon's hoard of ${base} gems grows by ${p}%. How many gems now?` : `A pile of ${base} logs shrinks by ${p}%. How many logs are left?`, answer: { kind: 'num', value: tidy(v), keys: ['.'] }, steps: [`${p}% of ${base} = ${show(tidy((base * p) / 100))}.`, `${base} ${up ? '+' : '−'} ${show(tidy((base * p) / 100))} = ${show(tidy(v))}`] };
    },
  },
  {
    id: 'g7-like-terms', grade: '7', strand: 'Expressions', title: 'Combine like terms', sample: '3x + 5 + 2x',
    gen: (r) => {
      const [a, b, d] = [int(r, 1, 9), int(r, 1, 12), int(r, 1, 12)];
      let c = nz(r, -9, 9);
      if (a + c === 0) c = c > 0 ? c + 1 : c - 1;
      const x = a + c;
      const k = b - d;
      const right = `${term(x)}${plus(k)}`;
      const big = `${term(a)} + ${b}${plus(c, 'x')} − ${d}`;
      return { text: 'Simplify.', big, answer: choice(r, right, [`${term(a + Math.abs(c))} + ${b + d}`, `${term(x)} + ${b + d}`, `${term(a * c)}${plus(k)}`]), steps: [`x terms: ${a} ${c < 0 ? '−' : '+'} ${Math.abs(c)} = ${show(x)}. Numbers: ${b} − ${d} = ${show(k)}.`, right] };
    },
  },
  {
    id: 'g7-twostep', grade: '7', strand: 'Equations', title: 'Two-step equations', sample: '3x − 4 = 11',
    gen: (r, lv) => {
      const x = lv ? nz(r, -12, 12) : int(r, 1, 12);
      let a = nz(r, lv ? -9 : 2, 9);
      // 1x would be a one-step equation.
      if (Math.abs(a) === 1) a *= 3;
      const b = nz(r, -20, 20);
      const c = a * x + b;
      return signed(x, [`${b < 0 ? 'Add' : 'Take away'} ${Math.abs(b)} on both sides: ${term(a)} = ${show(c - b)}.`, `Divide both sides by ${show(a)}: x = ${show(x)}`], 'Solve for x.', `${term(a)}${plus(b)} = ${show(c)}`);
    },
  },
  {
    id: 'g7-ineq', grade: '7', strand: 'Equations', title: 'Inequalities', sample: '2x + 3 > 11',
    gen: (r, lv) => {
      const x = int(r, -8, 12);
      let a = lv === 2 ? nz(r, -6, 6) : int(r, 2, 6);
      if (Math.abs(a) === 1) a *= 2;
      const b = nz(r, -10, 10);
      const sign = pick(r, ['>', '<', '≥', '≤']);
      const flip: Record<string, string> = { '>': '<', '<': '>', '≥': '≤', '≤': '≥' };
      const out = a < 0 ? flip[sign] : sign;
      const right = `x ${out} ${show(x)}`;
      return { text: 'Solve.', big: `${term(a)}${plus(b)} ${sign} ${show(a * x + b)}`, answer: choice(r, right, [`x ${flip[out]} ${show(x)}`, `x ${out} ${show(-x)}`, `x ${out} ${show(x + 1)}`]), steps: [`Get x alone like an equation.`, a < 0 ? 'Dividing by a negative flips the sign.' : 'Dividing by a positive keeps the sign.', right] };
    },
  },
  {
    id: 'g7-circle', grade: '7', strand: 'Geometry', title: 'Circles: area and circumference', sample: 'r = 5, use 3.14',
    gen: (r) => {
      const rad = int(r, 1, 12);
      const showD = r() < 0.4;
      const area = r() < 0.5;
      const v = area ? 3.14 * rad * rad : 2 * 3.14 * rad;
      return { text: `Use 3.14 for π. What is the ${area ? 'area' : 'circumference'}?`, visual: { kind: 'circle', r: rad, show: showD ? 'd' : 'r' }, answer: { kind: 'num', value: tidy(v), keys: ['.'] }, steps: [showD ? `Radius is half the diameter: ${rad}.` : `Radius: ${rad}.`, area ? `Area = π × r × r = 3.14 × ${rad} × ${rad}` : `Circumference = 2 × π × r = 2 × 3.14 × ${rad}`, show(tidy(v))] };
    },
  },
  {
    id: 'g7-angles', grade: '7', strand: 'Geometry', title: 'Complementary, supplementary and vertical angles', sample: '180° − 115°',
    gen: (r) => {
      const kind = pick(r, ['complementary', 'supplementary', 'vertical'] as const);
      const total = kind === 'complementary' ? 90 : 180;
      const a = int(r, 10, total - 10);
      if (kind === 'vertical') return { text: 'Two lines cross. Vertical angles sit opposite each other. One is ' + a + '°. What is the angle opposite it, in degrees?', answer: { kind: 'num', value: a }, steps: ['Vertical angles are equal.', `${a}`] };
      return { text: `Two ${kind} angles: one is ${a}°. What is the other, in degrees?`, answer: { kind: 'num', value: total - a }, steps: [`${kind === 'complementary' ? 'Complementary angles add to 90°.' : 'Supplementary angles add to 180°.'}`, `${total} − ${a} = ${total - a}`] };
    },
  },
  {
    id: 'g7-prob', grade: '7', strand: 'Probability', title: 'Probability', sample: '3 red of 8',
    gen: (r) => {
      const colors = ['red', 'blue', 'gold', 'green'];
      const counts = colors.map(() => int(r, 1, 6));
      const i = int(r, 0, 3);
      const total = counts.reduce((s, c) => s + c, 0);
      const [n, d] = simplify(counts[i], total);
      return { text: `A bag has ${colors.map((c, k) => `${counts[k]} ${c}`).join(', ')} gems. You pick one without looking. What is the chance it is ${colors[i]}? Simplest form, like 1/4.`, answer: { kind: 'frac', n, d, simplest: true, keys: ['/'] }, steps: [`Chance = ${colors[i]} gems ÷ all gems = ${counts[i]}/${total}.`, fracText(n, d)] };
    },
  },
  {
    id: 'g7-scale', grade: '7', strand: 'Ratios and percents', title: 'Scale drawings', sample: '1 cm = 5 km',
    gen: (r) => {
      const s = pick(r, [2, 5, 10, 20, 25, 50]);
      const cm = int(r, 2, 15);
      return { text: `On a map, 1 cm stands for ${s} km. Two caves are ${cm} cm apart on the map. How far apart are they, in km?`, answer: { kind: 'num', value: s * cm }, steps: [`Each cm is ${s} km.`, `${cm} × ${s} = ${s * cm}`] };
    },
  },
];
