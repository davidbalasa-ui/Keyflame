// Grade 6 skills: ratios, rates, percents, dividing fractions, GCF and LCM, integers, expressions, one-step equations, area, statistics.

import { choice, fracText, gcd, int, lcm, pick, plus, show, simplify, tidy } from './num';
import type { MathSkill, Problem } from './types';

const num = (value: number, steps: string[], text: string, big?: string, extra: Partial<Problem> = {}): Problem => ({ text, big, answer: { kind: 'num', value: tidy(value) }, steps, ...extra });
const signed = (value: number, steps: string[], text: string, big?: string, extra: Partial<Problem> = {}): Problem => ({ text, big, answer: { kind: 'num', value, keys: ['-'] }, steps, ...extra });

export const GRADE6: MathSkill[] = [
  {
    id: 'g6-ratio', grade: '6', strand: 'Ratios and percents', title: 'Equal ratios', sample: '3:4 = 9:?',
    gen: (r) => {
      const [a, b] = [int(r, 1, 9), int(r, 2, 10)];
      const k = int(r, 2, 8);
      return num(b * k, [`${a} was multiplied by ${k} to make ${a * k}.`, `Do the same: ${b} × ${k} = ${b * k}`], 'Fill in the missing number.', `${a} : ${b} = ${a * k} : ☐`);
    },
  },
  {
    id: 'g6-rate', grade: '6', strand: 'Ratios and percents', title: 'Unit rates', sample: 'km per hour',
    gen: (r, lv) => {
      const per = int(r, 3, lv ? 80 : 20);
      const t = int(r, 2, 9);
      return num(per, [`Divide to find the amount for 1.`, `${per * t} ÷ ${t} = ${per}`], `A dragon flies ${per * t} km in ${t} hours at a steady speed. How many km does it fly each hour?`);
    },
  },
  {
    id: 'g6-percent', grade: '6', strand: 'Ratios and percents', title: 'Percent of a number', sample: '25% of 80',
    gen: (r, lv) => {
      const p = pick(r, lv ? [5, 15, 20, 30, 40, 60, 75, 80, 12.5] : [10, 25, 50, 75]);
      const base = pick(r, [20, 40, 60, 80, 120, 200, 240, 400]);
      const v = (p / 100) * base;
      if (lv === 2 && Number.isInteger(v) && v > 0) return num(base, [`${p}% of the whole is ${v}.`, `${p}% = ${p / 100}`, `Whole = ${v} ÷ ${p / 100} = ${base}`], `${show(v)} is ${p}% of what number?`);
      return { text: 'Work it out.', big: `${p}% of ${base}`, answer: { kind: 'num', value: tidy(v), keys: ['.'] }, steps: [`${p}% = ${p}/100.`, `${base} × ${p} ÷ 100 = ${show(tidy(v))}`] };
    },
  },
  {
    id: 'g6-frac-div', grade: '6', strand: 'Fractions', title: 'Divide fractions', sample: '3/4 ÷ 2/5',
    gen: (r) => {
      const [d1, d2] = [pick(r, [2, 3, 4, 5, 6, 8]), pick(r, [2, 3, 4, 5, 6, 8])];
      const [a, b] = [int(r, 1, d1 + 2), int(r, 1, d2 - 1)];
      const [sn, sd] = simplify(a * d2, d1 * b);
      return { text: 'Divide. Simplest form, like 15/8.', big: `${a}/${d1} ÷ ${b}/${d2}`, answer: { kind: 'frac', n: sn, d: sd, simplest: true, keys: ['/'] }, steps: [`Flip the second fraction and multiply: ${a}/${d1} × ${d2}/${b}.`, `${a * d2}/${d1 * b} = ${fracText(sn, sd)}`] };
    },
  },
  {
    id: 'g6-gcf', grade: '6', strand: 'Multiply and divide', title: 'GCF and LCM', sample: 'GCF of 18 and 24',
    gen: (r) => {
      const g = int(r, 2, 12);
      const a = g * int(r, 1, 6);
      let b = g * int(r, 1, 6);
      if (a === b) b = a + g;
      return r() < 0.5
        ? num(gcd(a, b), [`List factors of each, find the biggest one in both.`, `${gcd(a, b)}`], `What is the greatest common factor of ${a} and ${b}?`)
        : num(lcm(a, b), [`List multiples of each, find the smallest one in both.`, `${lcm(a, b)}`], `What is the least common multiple of ${a} and ${b}?`);
    },
  },
  {
    id: 'g6-int-compare', grade: '6', strand: 'Integers', title: 'Compare integers', sample: '−7 ? −3',
    gen: (r) => {
      let [a, b] = [int(r, -20, 20), int(r, -20, 20)];
      // Comparing integers needs a negative in it.
      if (a >= 0 && b >= 0) (a + b) % 2 ? (a = -a - 1) : (b = -b - 1);
      const sign = a > b ? '>' : a < b ? '<' : '=';
      return { text: 'Which sign goes in the box?', big: `${show(a)}  ☐  ${show(b)}`, answer: choice(r, sign, ['<', '>', '=']), steps: ['On a number line, numbers to the right are bigger.', `${show(a)} ${sign} ${show(b)}`] };
    },
  },
  {
    id: 'g6-abs', grade: '6', strand: 'Integers', title: 'Absolute value', sample: '|−12|',
    gen: (r) => {
      let n = int(r, -50, 50);
      if (n > 0 && r() < 0.5) n = -n;
      return num(Math.abs(n), ['Absolute value is the distance from 0.', `${Math.abs(n)}`], 'Work it out.', `|${show(n)}|`);
    },
  },
  {
    id: 'g6-numline', grade: '6', strand: 'Integers', title: 'Integers on a number line', sample: 'dot at −4',
    gen: (r) => {
      const mark = int(r, -10, 10);
      return signed(mark, ['Count jumps from 0. Left of 0 is negative.', show(mark)], 'What number is at the dot?', undefined, { visual: { kind: 'numberLine', min: -10, max: 10, step: 1, mark, labels: true } });
    },
  },
  {
    id: 'g6-exp', grade: '6', strand: 'Exponents and roots', title: 'Whole-number exponents', sample: '3⁴',
    gen: (r) => {
      const b = int(r, 2, 10);
      const e = b <= 3 ? int(r, 2, 5) : int(r, 2, 3);
      const sup = '⁰¹²³⁴⁵⁶⁷⁸⁹';
      return num(b ** e, [`${b} multiplied by itself ${e} times.`, `${Array(e).fill(b).join(' × ')} = ${b ** e}`], 'Work it out.', `${b}${sup[e]}`);
    },
  },
  {
    id: 'g6-eval', grade: '6', strand: 'Expressions', title: 'Evaluate expressions', sample: '3x + 5, x = 4',
    gen: (r, lv) => {
      const x = int(r, 1, 10);
      const [a, b] = [int(r, 2, 9), int(r, 1, 20)];
      if (lv === 2) {
        const y = int(r, 1, 6);
        return num(a * x - y * b, [`Put in x = ${x}, y = ${y}.`, `${a} × ${x} − ${y} × ${b} = ${a * x} − ${y * b}`, show(a * x - y * b)], `Find the value when x = ${x} and y = ${y}.`, `${a}x${plus(-b, 'y')}`, { answer: { kind: 'num', value: a * x - y * b, keys: ['-'] } });
      }
      return num(a * x + b, [`Put in x = ${x}.`, `${a} × ${x} + ${b} = ${a * x + b}`], `Find the value when x = ${x}.`, `${a}x + ${b}`);
    },
  },
  {
    id: 'g6-equiv-expr', grade: '6', strand: 'Expressions', title: 'Equivalent expressions', sample: '3(x + 2)',
    gen: (r) => {
      const [a, b] = [int(r, 2, 9), int(r, 1, 9)];
      const right = `${a}x + ${a * b}`;
      return { text: 'Which is the same as this?', big: `${a}(x + ${b})`, answer: choice(r, right, [`${a}x + ${b}`, `x + ${a * b}`, `${a + b}x`]), steps: [`Multiply ${a} by each part inside: ${a} × x and ${a} × ${b}.`, right] };
    },
  },
  {
    id: 'g6-onestep', grade: '6', strand: 'Equations', title: 'One-step equations', sample: 'x + 7 = 15',
    gen: (r, lv) => {
      const x = int(r, 1, lv ? 50 : 20);
      const a = int(r, 2, 12);
      const forms: Array<[string, string]> = [
        [`x + ${a} = ${x + a}`, `Take ${a} from both sides: x = ${x + a} − ${a}.`],
        [`x − ${a} = ${x}`, `Add ${a} to both sides: x = ${x} + ${a}.`],
        [`${a}x = ${a * x}`, `Divide both sides by ${a}: x = ${a * x} ÷ ${a}.`],
        [`x ÷ ${a} = ${x}`, `Multiply both sides by ${a}: x = ${x} × ${a}.`],
      ];
      const i = int(r, 0, 3);
      const value = i === 1 ? x + a : i === 3 ? x * a : x;
      return num(value, [forms[i][1], `x = ${value}`], 'Solve for x.', forms[i][0]);
    },
  },
  {
    id: 'g6-area-tri', grade: '6', strand: 'Geometry', title: 'Area of triangles and parallelograms', sample: '½ × 8 × 5',
    gen: (r) => {
      const [b, h] = [2 * int(r, 2, 10), int(r, 2, 12)];
      return r() < 0.5
        ? num((b * h) / 2, ['Triangle area = base × height ÷ 2.', `${b} × ${h} ÷ 2 = ${(b * h) / 2}`], `A triangle has base ${b} cm and height ${h} cm. What is its area, in square cm?`, undefined, { visual: { kind: 'triangle', a: `${b} cm`, b: `h = ${h} cm`, c: '' } })
        : num(b * h, ['Parallelogram area = base × height.', `${b} × ${h} = ${b * h}`], `A parallelogram has base ${b} m and height ${h} m. What is its area, in square m?`);
    },
  },
  {
    id: 'g6-stats', grade: '6', strand: 'Data', title: 'Mean, median, mode, range', sample: '4, 8, 6, 2',
    gen: (r) => {
      const n = pick(r, [5, 5, 6]);
      let vals = Array.from({ length: n }, () => int(r, 1, 20));
      const which = pick(r, ['mean', 'median', 'range', 'mode'] as const);
      if (which === 'mean') {
        const sum = vals.reduce((s, v) => s + v, 0);
        vals[n - 1] += (n - (sum % n)) % n;
      }
      if (which === 'mode') vals[1] = vals[0];
      if (which === 'mode') vals = vals.map((v, i) => (i > 1 && v === vals[0] ? v + 1 : v));
      const sorted = [...vals].sort((a, b) => a - b);
      const sum = vals.reduce((s, v) => s + v, 0);
      const counts = new Map<number, number>();
      for (const v of vals) counts.set(v, (counts.get(v) ?? 0) + 1);
      const top = Math.max(...counts.values());
      const modes = [...counts].filter(([, c]) => c === top).map(([v]) => v);
      if (which === 'mode' && modes.length !== 1) return GRADE6.find((s) => s.id === 'g6-stats')!.gen(r, 0);
      const value = which === 'mean' ? sum / n : which === 'median' ? (n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2) : which === 'range' ? sorted[n - 1] - sorted[0] : modes[0];
      const step = which === 'mean' ? `Add them (${sum}) and divide by ${n}.` : which === 'median' ? `Put them in order: ${sorted.join(', ')}. Find the middle.` : which === 'range' ? `Biggest − smallest: ${sorted[n - 1]} − ${sorted[0]}.` : 'The number that shows up most.';
      return { text: `What is the ${which}?`, big: vals.join(', '), answer: { kind: 'num', value: tidy(value), keys: ['.'] }, steps: [step, show(tidy(value))] };
    },
  },
];
