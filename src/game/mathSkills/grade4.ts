// Grade 4 skills: multi-digit work, long division, factors, fraction equivalence and adding, decimals, angles.

import { choice, columnSteps, count, fracText, gcd, int, pick, show, simplify } from './num';
import type { MathSkill, Problem } from './types';

const num = (value: number, steps: string[], text: string, big?: string, extra: Partial<Problem> = {}): Problem => ({ text, big, answer: { kind: 'num', value }, steps, ...extra });
const factors = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1).filter((k) => n % k === 0);

export const GRADE4: MathSkill[] = [
  {
    id: 'g4-addsub-big', grade: '4', strand: 'Add and subtract', title: 'Add and take away big numbers', sample: '45,302 − 18,947',
    gen: (r, lv) => {
      const max = lv === 2 ? 999999 : lv ? 99999 : 9999;
      const a = int(r, Math.ceil(max / 10), max);
      const b = int(r, Math.ceil(max / 20), a - 1);
      return r() < 0.5
        ? num(a + b, [...columnSteps(a, b, '+'), `${show(a)} + ${show(b)} = ${show(a + b)}`], 'Add.', `${show(a)} + ${show(b)}`)
        : num(a - b, [...columnSteps(a, b, '−'), `${show(a)} − ${show(b)} = ${show(a - b)}`], 'Take away.', `${show(a)} − ${show(b)}`);
    },
  },
  {
    id: 'g4-mult-1d', grade: '4', strand: 'Multiply and divide', title: 'Multiply by 1 digit', sample: '346 × 7',
    gen: (r, lv) => {
      const a = int(r, lv ? 100 : 12, lv === 2 ? 9999 : lv ? 999 : 99);
      const b = int(r, 2, 9);
      const parts = String(a).split('').reverse().map((d, i) => Number(d) * 10 ** i).filter(Boolean).reverse();
      return num(a * b, [`Split ${show(a)}: ${parts.map(show).join(' + ')}.`, `Multiply each by ${b} and add.`, `${show(a)} × ${b} = ${show(a * b)}`], 'Multiply.', `${show(a)} × ${b}`);
    },
  },
  {
    id: 'g4-mult-2d', grade: '4', strand: 'Multiply and divide', title: 'Multiply 2 digits by 2 digits', sample: '34 × 27',
    gen: (r) => {
      const a = int(r, 11, 99);
      const b = int(r, 11, 99);
      const t = Math.floor(b / 10) * 10;
      return num(a * b, [`${a} × ${t} = ${a * t}.`, `${a} × ${b % 10} = ${a * (b % 10)}.`, `${a * t} + ${a * (b % 10)} = ${a * b}`], 'Multiply.', `${a} × ${b}`);
    },
  },
  {
    id: 'g4-div', grade: '4', strand: 'Multiply and divide', title: 'Long division by 1 digit', sample: '738 ÷ 6',
    gen: (r, lv) => {
      const b = int(r, 2, 9);
      const q = int(r, lv ? 100 : 12, lv === 2 ? 999 : lv ? 499 : 99);
      return num(q, [`How many ${b}s fit into each place, left to right?`, `${q} × ${b} = ${b * q}`, `${show(b * q)} ÷ ${b} = ${q}`], 'Divide.', `${show(b * q)} ÷ ${b}`);
    },
  },
  {
    id: 'g4-rem', grade: '4', strand: 'Multiply and divide', title: 'Division with remainders', sample: '47 ÷ 6 = 7 R5',
    gen: (r, lv) => {
      const b = int(r, 2, 9);
      const q = int(r, 2, lv ? 99 : 12);
      const rem = int(r, 1, b - 1);
      const n = b * q + rem;
      const right = `${q} R${rem}`;
      const wrong = [`${q + 1} R${rem}`, `${q} R${rem === b - 1 ? rem - 1 || b : rem + 1}`, `${q > 2 ? q - 1 : q + 2} R${rem}`];
      return { text: 'Divide. Which answer is right?', big: `${n} ÷ ${b}`, answer: choice(r, right, wrong), steps: [`${q} × ${b} = ${q * b}.`, `${n} − ${q * b} = ${rem} left over.`, `${q} R${rem}`] };
    },
  },
  {
    id: 'g4-factors', grade: '4', strand: 'Multiply and divide', title: 'Factors and multiples', sample: 'factors of 24',
    gen: (r, lv) => {
      const n = int(r, 6, lv ? 100 : 40);
      const fs = factors(n);
      // Counting every factor is slow for big numbers, so count questions stay at 48 or less.
      if (n <= 48 && r() < 0.5) return num(fs.length, [`Find pairs that multiply to ${n}.`, `${fs.join(', ')}`, `${fs.length} factors`], `How many factors does ${n} have?`);
      const k = int(r, 2, 12);
      const yes = n % k === 0;
      return { text: `Is ${k} a factor of ${n}?`, answer: choice(r, yes ? 'Yes' : 'No', ['Yes', 'No']), steps: [`${n} ÷ ${k} = ${yes ? n / k : `${Math.floor(n / k)} R${n % k}`}.`, yes ? 'No remainder, so yes.' : 'There is a remainder, so no.'] };
    },
  },
  {
    id: 'g4-prime', grade: '4', strand: 'Multiply and divide', title: 'Prime or composite', sample: '29?',
    gen: (r) => {
      const n = int(r, 2, 99);
      const prime = factors(n).length === 2;
      return { text: 'Is this number prime or composite?', big: String(n), answer: choice(r, prime ? 'Prime' : 'Composite', ['Prime', 'Composite']), steps: [`Factors of ${n}: ${factors(n).join(', ')}.`, prime ? 'Only 1 and itself, so prime.' : 'More than two factors, so composite.'] };
    },
  },
  {
    id: 'g4-round-big', grade: '4', strand: 'Place value', title: 'Round big numbers', sample: '47,382 → 47,000',
    gen: (r) => {
      const n = int(r, 1000, 999999);
      const to = pick(r, [10, 100, 1000, 10000].filter((x) => x * 10 <= n));
      const out = Math.round(n / to) * to;
      return num(out, [`Look at the digit just right of the ${show(to)}s place.`, `5 or more rounds up.`, show(out)], `Round to the nearest ${show(to)}.`, show(n));
    },
  },
  {
    id: 'g4-frac-equiv', grade: '4', strand: 'Fractions', title: 'Equal fractions and simplest form', sample: '6/8 = 3/4',
    gen: (r, lv) => {
      const d = pick(r, [2, 3, 4, 5, 6, 8, 10, 12]);
      let n = int(r, 1, d - 1);
      const k = int(r, 2, 5);
      if (lv === 0) return num(n * k, [`Multiply top and bottom by the same number: ${k}.`, `${n * k}`], 'What number goes in the box?', `${n}/${d} = ☐/${d * k}`);
      [n] = simplify(n, d);
      const [sn, sd] = simplify(n * k, d * k);
      return { text: 'Write in simplest form, like 3/4.', big: `${n * k}/${d * k}`, answer: { kind: 'frac', n: sn, d: sd, simplest: true, keys: ['/'] }, steps: [`The biggest number that divides ${n * k} and ${d * k} is ${gcd(n * k, d * k)}.`, `${fracText(sn, sd)}`] };
    },
  },
  {
    id: 'g4-frac-compare', grade: '4', strand: 'Fractions', title: 'Compare unlike fractions', sample: '2/3 ? 3/5',
    gen: (r) => {
      const d1 = pick(r, [2, 3, 4, 5, 6, 8, 10, 12]);
      const d2 = pick(r, [2, 3, 4, 5, 6, 8, 10, 12]);
      const a = int(r, 1, d1 - 1);
      const b = int(r, 1, d2 - 1);
      const sign = a * d2 > b * d1 ? '>' : a * d2 < b * d1 ? '<' : '=';
      return { text: 'Which sign goes in the box?', big: `${a}/${d1}  ☐  ${b}/${d2}`, answer: choice(r, sign, ['<', '>', '=']), steps: [`Cross multiply: ${a} × ${d2} = ${a * d2}, ${b} × ${d1} = ${b * d1}.`, `${a}/${d1} ${sign} ${b}/${d2}`] };
    },
  },
  {
    id: 'g4-frac-add', grade: '4', strand: 'Fractions', title: 'Add and subtract like fractions', sample: '3/8 + 2/8',
    gen: (r, lv) => {
      const d = pick(r, [3, 4, 5, 6, 8, 10, 12]);
      const a = int(r, 1, d - 1);
      const b = int(r, 1, lv ? d : d - a);
      const plus = r() < 0.6 || a <= b;
      const n = plus ? a + b : a - b;
      return { text: 'Type the answer as a fraction, like 5/8.', big: `${a}/${d} ${plus ? '+' : '−'} ${b}/${d}`, answer: { kind: 'frac', n, d, keys: ['/'] }, steps: ['Same bottom numbers: keep the bottom, work with the tops.', `${a} ${plus ? '+' : '−'} ${b} = ${n}`, `${n}/${d}`] };
    },
  },
  {
    id: 'g4-mixed', grade: '4', strand: 'Fractions', title: 'Mixed numbers', sample: '2 1/3 = 7/3',
    gen: (r) => {
      const d = pick(r, [2, 3, 4, 5, 6, 8]);
      const w = int(r, 1, 5);
      const n = int(r, 1, d - 1);
      return { text: 'Write as an improper fraction, like 7/3.', big: `${w} ${n}/${d}`, answer: { kind: 'frac', n: w * d + n, d, keys: ['/'] }, steps: [`${count(w, 'whole')} = ${w * d}/${d}.`, `${w * d} + ${n} = ${w * d + n}`, `${w * d + n}/${d}`] };
    },
  },
  {
    id: 'g4-frac-whole', grade: '4', strand: 'Fractions', title: 'Multiply a fraction by a whole', sample: '4 × 2/3',
    gen: (r) => {
      const d = pick(r, [2, 3, 4, 5, 6, 8, 10]);
      const n = int(r, 1, d - 1);
      const k = int(r, 2, 9);
      return { text: 'Multiply. A fraction like 8/3 is fine.', big: `${k} × ${n}/${d}`, answer: { kind: 'frac', n: k * n, d, keys: ['/'] }, steps: [`Multiply the top: ${k} × ${n} = ${k * n}.`, `${k * n}/${d}`] };
    },
  },
  {
    id: 'g4-dec-frac', grade: '4', strand: 'Decimals', title: 'Tenths and hundredths', sample: '0.7 = 7/10',
    gen: (r, lv) => {
      const hund = lv > 0 && r() < 0.6;
      const n = hund ? int(r, 1, 99) : int(r, 1, 9);
      const d = hund ? 100 : 10;
      const dec = show(n / d);
      if (r() < 0.5) return num(n / d, [`${n}/${d} means ${n} ${hund ? 'hundredth' : 'tenth'}${n === 1 ? '' : 's'}.`, dec], 'Write as a decimal.', `${n}/${d}`, { answer: { kind: 'num', value: n / d, keys: ['.'] } });
      return { text: 'Write as a fraction with 10 or 100 on the bottom.', big: dec, answer: { kind: 'frac', n, d, keys: ['/'] }, steps: [`${dec} is ${n} ${hund ? 'hundredth' : 'tenth'}${n === 1 ? '' : 's'}.`, `${n}/${d}`] };
    },
  },
  {
    id: 'g4-dec-compare', grade: '4', strand: 'Decimals', title: 'Compare decimals', sample: '0.4 ? 0.38',
    gen: (r) => {
      const a = int(r, 1, 99) / (r() < 0.5 ? 10 : 100);
      const b = int(r, 1, 99) / (r() < 0.5 ? 10 : 100);
      const sign = a > b ? '>' : a < b ? '<' : '=';
      return { text: 'Which sign goes in the box?', big: `${show(a)}  ☐  ${show(b)}`, answer: choice(r, sign, ['<', '>', '=']), steps: [`Give both the same number of places: ${a.toFixed(2)} and ${b.toFixed(2)}.`, `${show(a)} ${sign} ${show(b)}`] };
    },
  },
  {
    id: 'g4-angle-kind', grade: '4', strand: 'Geometry', title: 'Kinds of angles', sample: 'acute, right, obtuse',
    gen: (r) => {
      const deg = pick(r, [int(r, 15, 80), 90, int(r, 100, 170), 180]);
      const name = deg < 90 ? 'Acute' : deg === 90 ? 'Right' : deg < 180 ? 'Obtuse' : 'Straight';
      return { text: 'What kind of angle is this?', visual: { kind: 'angle', deg }, answer: choice(r, name, ['Acute', 'Right', 'Obtuse', 'Straight']), steps: ['Less than 90° is acute, exactly 90° is right, between 90° and 180° is obtuse, 180° is straight.', `${deg}°: ${name}`] };
    },
  },
  {
    id: 'g4-angle-add', grade: '4', strand: 'Geometry', title: 'Missing angles', sample: '90° − 35°',
    gen: (r) => {
      const total = pick(r, [90, 180, 360]);
      const a = int(r, 10, total - 10);
      return num(total - a, [`The angles add up to ${total}°.`, `${total} − ${a} = ${total - a}`], `Two angles together make ${total}°. One is ${a}°. What is the other, in degrees?`);
    },
  },
  {
    id: 'g4-area-missing', grade: '4', strand: 'Measurement', title: 'Area and perimeter puzzles', sample: 'area 48, side 6',
    gen: (r) => {
      const w = int(r, 3, 15);
      const h = int(r, 3, 15);
      return r() < 0.5
        ? num(h, [`Area = length × width.`, `${w * h} ÷ ${w} = ${h}`], `A rectangle has area ${w * h} square m. One side is ${w} m. How long is the other side, in m?`)
        : num(w * h, [`First find the missing side: ${2 * (w + h)} ÷ 2 − ${w} = ${h}.`, `Area: ${w} × ${h} = ${w * h}`], `A rectangle has perimeter ${2 * (w + h)} m and one side ${w} m. What is its area, in square m?`);
    },
  },
  {
    id: 'g4-units', grade: '4', strand: 'Measurement', title: 'Convert units', sample: '3 m = ? cm',
    gen: (r) => {
      const [big, small, k] = pick(r, [['m', 'cm', 100], ['km', 'm', 1000], ['kg', 'g', 1000], ['L', 'mL', 1000], ['hours', 'minutes', 60], ['minutes', 'seconds', 60], ['feet', 'inches', 12], ['yards', 'feet', 3]] as const);
      const n = int(r, 2, 12);
      return num(n * k, [`1 ${big.replace(/s$/, '')} = ${k} ${small}.`, `${n} × ${k} = ${n * k}`], `${n} ${big} = how many ${small}?`);
    },
  },
  {
    id: 'g4-pattern', grade: '4', strand: 'Patterns', title: 'Number patterns', sample: '3, 7, 11, …',
    gen: (r, lv) => {
      const start = int(r, 1, 20);
      if (lv === 2) {
        const k = pick(r, [2, 3]);
        const seq = [0, 1, 2, 3].map((i) => start * k ** i);
        return num(start * k ** 4, [`Each number is ${k} times the last.`, `${seq[3]} × ${k} = ${start * k ** 4}`], 'What comes next?', `${seq.join(', ')}, ?`);
      }
      const step = int(r, 2, 12);
      const seq = [0, 1, 2, 3].map((i) => start + i * step);
      return num(start + 4 * step, [`Each number is ${step} more than the last.`, `${seq[3]} + ${step} = ${start + 4 * step}`], 'What comes next?', `${seq.join(', ')}, ?`);
    },
  },
];
