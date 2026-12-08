// Grade 5 skills: multi-digit multiply and divide, decimals, unlike fractions, volume, the coordinate plane.

import { fracText, int, lcm, pick, show, simplify, tidy } from './num';
import type { MathSkill, Problem } from './types';

const num = (value: number, steps: string[], text: string, big?: string, extra: Partial<Problem> = {}): Problem => ({ text, big, answer: { kind: 'num', value: tidy(value) }, steps, ...extra });
const dec = (value: number, steps: string[], text: string, big?: string): Problem => ({ text, big, answer: { kind: 'num', value: tidy(value), keys: ['.'] }, steps });
const D = [2, 3, 4, 5, 6, 8, 10, 12];

/**
 * Partial quotients, a place at a time: for 1,288 ÷ 23, "23 × 50 = 1,150, 138 left", then
 * "23 × 6 = 138, 0 left", then "50 + 6 = 56". Kids can do every line on their own.
 */
export function divSteps(n: number, b: number): string[] {
  const q = Math.floor(n / b);
  const parts = String(q).split('').map((d, i, all) => Number(d) * 10 ** (all.length - 1 - i)).filter((x) => x > 0);
  let left = n;
  const lines = parts.map((part) => {
    left -= b * part;
    return `${b} × ${show(part)} = ${show(b * part)}, ${show(left)} left`;
  });
  return [`How many ${b}s fit? Take big chunks first.`, ...lines, parts.length > 1 ? `${parts.map(show).join(' + ')} = ${show(q)}` : show(q)];
}

export const GRADE5: MathSkill[] = [
  {
    id: 'g5-mult', grade: '5', strand: 'Multiply and divide', title: 'Multiply multi-digit numbers', sample: '427 × 36',
    gen: (r, lv) => {
      const a = int(r, 100, lv === 2 ? 9999 : 999);
      const b = int(r, 11, lv ? 99 : 30);
      const t = Math.floor(b / 10) * 10;
      return num(a * b, [`${show(a)} × ${t} = ${show(a * t)}.`, `${show(a)} × ${b % 10} = ${show(a * (b % 10))}.`, `Add: ${show(a * b)}`], 'Multiply.', `${show(a)} × ${b}`);
    },
  },
  {
    id: 'g5-div2', grade: '5', strand: 'Multiply and divide', title: 'Divide by 2 digits', sample: '1,288 ÷ 23',
    gen: (r, lv) => {
      const b = int(r, 11, lv ? 99 : 30);
      const q = int(r, 11, lv === 2 ? 999 : 99);
      return num(q, divSteps(b * q, b), 'Divide.', `${show(b * q)} ÷ ${b}`);
    },
  },
  {
    id: 'g5-order', grade: '5', strand: 'Expressions', title: 'Order of operations', sample: '(6 + 4) × 3',
    gen: (r, lv) => {
      const [a, b, c] = [int(r, 2, 12), int(r, 2, 12), int(r, 2, 9)];
      const forms: Array<[string, number, string]> = [
        [`(${a} + ${b}) × ${c}`, (a + b) * c, `Brackets first: ${a + b}, then × ${c}.`],
        [`${a} + ${b} × ${c}`, a + b * c, `Multiply first: ${b * c}, then add ${a}.`],
        [`${a * c} ÷ ${c} + ${b}`, a + b, `Divide first: ${a}, then add ${b}.`],
        [`${c} × (${a + b} − ${b})`, c * a, `Brackets first: ${a}, then × ${c}.`],
      ];
      const [big, v, s] = pick(r, lv ? forms : forms.slice(0, 2));
      return num(v, ['Brackets, then × and ÷, then + and −.', s, `${v}`], 'Work it out.', big);
    },
  },
  {
    id: 'g5-pow10', grade: '5', strand: 'Decimals', title: 'Multiply and divide by 10, 100, 1000', sample: '3.6 × 100',
    gen: (r) => {
      const n = int(r, 1, 999) / pick(r, [1, 10, 100]);
      const p = pick(r, [10, 100, 1000]);
      const up = r() < 0.5;
      const v = up ? n * p : n / p;
      const z = String(p).length - 1;
      return dec(v, [`${up ? 'Times' : 'Divided by'} ${show(p)}: move the point ${z} place${z > 1 ? 's' : ''} ${up ? 'right' : 'left'}.`, show(v)], 'Work it out.', `${show(n)} ${up ? '×' : '÷'} ${show(p)}`);
    },
  },
  {
    id: 'g5-dec-add', grade: '5', strand: 'Decimals', title: 'Add and subtract decimals', sample: '4.75 + 2.6',
    gen: (r, lv) => {
      const a = int(r, 10, lv ? 9999 : 999) / 100;
      const b = int(r, 1, lv ? 999 : 99) / pick(r, [10, 100]);
      const plus = r() < 0.5 || b > a;
      const v = plus ? a + b : a - b;
      return dec(v, ['Line up the decimal points. Fill gaps with zeros.', `${show(a)} ${plus ? '+' : '−'} ${show(b)} = ${show(v)}`], 'Work it out.', `${show(a)} ${plus ? '+' : '−'} ${show(b)}`);
    },
  },
  {
    id: 'g5-dec-mult', grade: '5', strand: 'Decimals', title: 'Multiply decimals', sample: '2.4 × 0.3',
    gen: (r, lv) => {
      const a = int(r, 2, lv ? 99 : 20) / 10;
      const b = lv === 2 ? int(r, 2, 99) / 10 : int(r, 2, 9) / (r() < 0.5 ? 1 : 10);
      const places = (String(a).split('.')[1]?.length ?? 0) + (String(b).split('.')[1]?.length ?? 0);
      return dec(a * b, [`Multiply without the points: ${Math.round(a * 10 ** (String(a).split('.')[1]?.length ?? 0))} × ${Math.round(b * 10 ** (String(b).split('.')[1]?.length ?? 0))}.`, `Put back ${places} decimal place${places === 1 ? '' : 's'}.`, show(tidy(a * b))], 'Multiply.', `${show(a)} × ${show(b)}`);
    },
  },
  {
    id: 'g5-dec-div', grade: '5', strand: 'Decimals', title: 'Divide decimals', sample: '7.2 ÷ 4',
    gen: (r, lv) => {
      const b = lv === 2 ? pick(r, [0.2, 0.4, 0.5, 0.3, 0.6]) : int(r, 2, 9);
      const q = int(r, 2, 99) / 10;
      const a = tidy(q * b);
      return dec(q, lv === 2 ? [`Make the divisor whole: times both by 10.`, `${show(a * 10)} ÷ ${show(b * 10)} = ${show(q)}`] : [`Divide as usual; keep the point above the point.`, `${show(a)} ÷ ${b} = ${show(q)}`], 'Divide.', `${show(a)} ÷ ${show(b)}`);
    },
  },
  {
    id: 'g5-dec-round', grade: '5', strand: 'Decimals', title: 'Round decimals', sample: '3.468 → 3.47',
    gen: (r) => {
      const t = int(r, 1000, 99999);
      const n = t / 1000;
      const [to, places] = pick(r, [['whole number', 0], ['tenth', 1], ['hundredth', 2]] as const);
      // Round the whole thousandths, not the decimal: 1.005 * 100 is 100.49999 in floating point.
      const d = 10 ** (3 - places);
      const v = (Math.floor(t / d) + (2 * (t % d) >= d ? 1 : 0)) / 10 ** places;
      return dec(v, [`Look one place past the ${to}: 5 or more rounds up.`, show(v)], `Round to the nearest ${to}.`, show(n));
    },
  },
  {
    id: 'g5-frac-add', grade: '5', strand: 'Fractions', title: 'Add and subtract unlike fractions', sample: '2/3 + 1/4',
    gen: (r, lv) => {
      const d1 = pick(r, D);
      let d2 = pick(r, D);
      if (d2 === d1) d2 = d1 === 12 ? 4 : d1 + (d1 % 2 ? 1 : 2) > 12 ? 3 : d1 + (d1 % 2 ? 1 : 2);
      const a = int(r, 1, lv ? 2 * d1 : d1 - 1);
      const b = int(r, 1, d2 - 1);
      const L = lcm(d1, d2);
      const plus = r() < 0.6 || a / d1 < b / d2;
      const n = plus ? a * (L / d1) + b * (L / d2) : a * (L / d1) - b * (L / d2);
      const [sn, sd] = simplify(n, L);
      return { text: 'Type the answer in simplest form, like 11/12.', big: `${a}/${d1} ${plus ? '+' : '−'} ${b}/${d2}`, answer: { kind: 'frac', n: sn, d: sd, simplest: true, keys: ['/'] }, steps: [`Common bottom number: ${L}.`, `${a * (L / d1)}/${L} ${plus ? '+' : '−'} ${b * (L / d2)}/${L} = ${n}/${L}`, fracText(sn, sd)] };
    },
  },
  {
    id: 'g5-frac-mult', grade: '5', strand: 'Fractions', title: 'Multiply fractions', sample: '2/3 × 3/5',
    gen: (r) => {
      const [d1, d2] = [pick(r, D), pick(r, D)];
      const [a, b] = [int(r, 1, d1), int(r, 1, d2)];
      const [sn, sd] = simplify(a * b, d1 * d2);
      return { text: 'Multiply. Simplest form, like 2/5.', big: `${a}/${d1} × ${b}/${d2}`, answer: { kind: 'frac', n: sn, d: sd, simplest: true, keys: ['/'] }, steps: [`Tops: ${a} × ${b} = ${a * b}. Bottoms: ${d1} × ${d2} = ${d1 * d2}.`, `${a * b}/${d1 * d2} = ${fracText(sn, sd)}`] };
    },
  },
  {
    id: 'g5-frac-div', grade: '5', strand: 'Fractions', title: 'Divide with unit fractions', sample: '4 ÷ 1/3',
    gen: (r) => {
      const d = int(r, 2, 9);
      const w = int(r, 2, 9);
      if (r() < 0.5) return num(w * d, [`How many 1/${d}s fit in ${w}? Each whole holds ${d}.`, `${w} × ${d} = ${w * d}`], 'Divide.', `${w} ÷ 1/${d}`);
      return { text: 'Divide. Type a fraction, like 1/12.', big: `1/${d} ÷ ${w}`, answer: { kind: 'frac', n: 1, d: d * w, keys: ['/'] }, steps: [`Split 1/${d} into ${w} equal parts.`, `1/${d * w}`] };
    },
  },
  {
    id: 'g5-volume', grade: '5', strand: 'Measurement', title: 'Volume of boxes', sample: '3 × 4 × 5',
    gen: (r) => {
      const [l, w, h] = [int(r, 2, 12), int(r, 2, 10), int(r, 2, 10)];
      return num(l * w * h, ['Volume = length × width × height.', `${l} × ${w} × ${h} = ${l * w * h}`], 'What is the volume, in cubic units?', undefined, { visual: { kind: 'prism', l, w, h } });
    },
  },
  {
    id: 'g5-coord', grade: '5', strand: 'Geometry', title: 'Points on a grid', sample: '(3, 5)',
    gen: (r) => {
      const x = int(r, 0, 10);
      const y = int(r, 0, 10);
      return { text: 'Where is the dragon? Type x, then y, split by a comma (3,5).', visual: { kind: 'grid', points: [{ x, y, label: 'dragon' }], size: 10 }, answer: { kind: 'pair', a: x, b: y }, steps: [`Go across first: ${x}. Then up: ${y}.`, `(${x}, ${y})`] };
    },
  },
  {
    id: 'g5-units', grade: '5', strand: 'Measurement', title: 'Convert measures with decimals', sample: '2.5 kg = ? g',
    gen: (r) => {
      const [big, small, k] = pick(r, [['m', 'cm', 100], ['km', 'm', 1000], ['kg', 'g', 1000], ['L', 'mL', 1000]] as const);
      const n = int(r, 11, 99) / 10;
      if (r() < 0.5) return num(n * k, [`1 ${big} = ${k} ${small}.`, `${show(n)} × ${k} = ${show(n * k)}`], `${show(n)} ${big} = how many ${small}?`);
      return dec(n, [`${k} ${small} = 1 ${big}.`, `${show(n * k)} ÷ ${k} = ${show(n)}`], `${show(tidy(n * k))} ${small} = how many ${big}?`);
    },
  },
];
