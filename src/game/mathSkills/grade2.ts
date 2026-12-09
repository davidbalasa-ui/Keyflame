// Grade 2 skills: adding and taking away to 1000, place value, time, coins, arrays, graphs.

import { choice, columnSteps, count, int, pick, show } from './num';
import type { MathSkill, Problem } from './types';

const num = (value: number, steps: string[], text: string, big?: string, extra: Partial<Problem> = {}): Problem => ({
  text,
  big,
  answer: { kind: 'num', value },
  steps,
  ...extra,
});

const addSteps = (a: number, b: number): string[] => {
  const s = a + b;
  const ones = (a % 10) + (b % 10);
  if (ones >= 10 && a >= 10) return [`Ones: ${a % 10} + ${b % 10} = ${ones}. Write ${ones % 10}, carry 1 ten.`, `Tens: add them up with the carried 1.`, `${a} + ${b} = ${s}`];
  return [`Add the ones, then the tens.`, `${a} + ${b} = ${s}`];
};
const subSteps = (a: number, b: number): string[] => {
  const d = a - b;
  if (a % 10 < b % 10) return [`${a % 10} is less than ${b % 10}, so borrow 1 ten: ${(a % 10) + 10} − ${b % 10} = ${(a % 10) + 10 - (b % 10)}.`, `Then take away the tens.`, `${a} − ${b} = ${d}`];
  return [`Take away the ones, then the tens.`, `${a} − ${b} = ${d}`];
};
const NAMES = ['Ember', 'Pip', 'Sky', 'Nova', 'Flint', 'Willow', 'Rook'];

export const GRADE2: MathSkill[] = [
  {
    id: 'g2-add-1d', grade: '2', strand: 'Add and subtract', title: 'Add a 1-digit number', sample: '47 + 6',
    gen: (r, lv) => {
      const a = int(r, 10, lv ? 95 : 60);
      const b = int(r, 2, 9);
      return num(a + b, addSteps(a, b), 'Add.', `${a} + ${b}`);
    },
  },
  {
    id: 'g2-add-2d', grade: '2', strand: 'Add and subtract', title: 'Add two 2-digit numbers', sample: '38 + 45',
    gen: (r, lv) => {
      let a = int(r, 11, 69);
      let b = int(r, 11, 99 - a);
      if (lv === 0) while ((a % 10) + (b % 10) >= 10) [a, b] = [int(r, 11, 69), int(r, 11, 30)];
      return num(a + b, addSteps(a, b), 'Add.', `${a} + ${b}`);
    },
  },
  {
    id: 'g2-sub-2d', grade: '2', strand: 'Add and subtract', title: 'Take away 2-digit numbers', sample: '72 − 35',
    gen: (r, lv) => {
      const a = int(r, 30, 99);
      let b = int(r, 11, a - 5);
      if (lv === 0) while (a % 10 < b % 10) b = int(r, 10, a - 1);
      return num(a - b, subSteps(a, b), 'Take away.', `${a} − ${b}`);
    },
  },
  {
    id: 'g2-add3', grade: '2', strand: 'Add and subtract', title: 'Add three numbers', sample: '8 + 6 + 4',
    gen: (r, lv) => {
      const top = lv ? 30 : 10;
      const [a, b, c] = [int(r, 2, top), int(r, 2, top), int(r, 2, top)];
      return num(a + b + c, [`Look for a pair that is easy to add first.`, `${a} + ${b} = ${a + b}, then + ${c}.`, `${a + b + c}`], 'Add.', `${a} + ${b} + ${c}`);
    },
  },
  {
    id: 'g2-add-3d', grade: '2', strand: 'Add and subtract', title: 'Add 3-digit numbers', sample: '345 + 278',
    gen: (r, lv) => {
      const a = int(r, 100, lv === 2 ? 699 : 499);
      const b = int(r, lv ? 100 : 10, 999 - a);
      return num(a + b, [...columnSteps(a, b, '+'), `${a} + ${b} = ${a + b}`], 'Add.', `${a} + ${b}`);
    },
  },
  {
    id: 'g2-sub-3d', grade: '2', strand: 'Add and subtract', title: 'Take away 3-digit numbers', sample: '612 − 247',
    gen: (r, lv) => {
      const a = int(r, 200, 999);
      const b = int(r, lv ? 100 : 10, a - 1);
      return num(a - b, [...columnSteps(a, b, '−'), `${a} − ${b} = ${a - b}`], 'Take away.', `${a} − ${b}`);
    },
  },
  {
    id: 'g2-word', grade: '2', strand: 'Add and subtract', title: 'Story problems', sample: 'gems in all',
    gen: (r, lv) => {
      const who = pick(r, NAMES);
      const a = int(r, 12, lv ? 90 : 40);
      const b = int(r, 5, lv ? 60 : 25);
      if (r() < 0.5) return num(a + b, [`"In all" means add.`, `${a} + ${b} = ${a + b}`], `${who} has ${a} gems and finds ${b} more. How many gems does ${who} have in all?`);
      const big = a + b;
      return num(a, [`"How many are left" means take away.`, `${big} − ${b} = ${a}`], `A nest has ${big} pinecones. A dragon carries ${b} away. How many are left?`);
    },
  },
  {
    id: 'g2-pv', grade: '2', strand: 'Place value', title: 'Hundreds, tens and ones', sample: '3 hundreds',
    gen: (r, lv) => {
      const h = int(r, 1, 9);
      const t = int(r, 0, 9);
      const o = int(r, 0, 9);
      const n = h * 100 + t * 10 + o;
      if (lv === 0) return num(n, [`${count(h, 'hundred')} = ${h * 100}, ${count(t, 'ten')} = ${t * 10}, ${count(o, 'one')} = ${o}.`, `${h * 100} + ${t * 10} + ${o} = ${n}`], 'What number do the blocks show?', undefined, { visual: { kind: 'blocks', hundreds: h, tens: t, ones: o } });
      const place = pick(r, ['hundreds', 'tens', 'ones'] as const);
      const digit = place === 'hundreds' ? h : place === 'tens' ? t : o;
      return num(digit, [`${n}: ${count(h, 'hundred')}, ${count(t, 'ten')}, ${count(o, 'one')}.`, `${digit}`], `What digit is in the ${place} place?`, show(n));
    },
  },
  {
    id: 'g2-compare', grade: '2', strand: 'Place value', title: 'Compare numbers to 1000', sample: '462 ? 426',
    gen: (r) => {
      const a = int(r, 100, 999);
      let b = r() < 0.15 ? a : int(r, 100, 999);
      if (r() < 0.5 && b !== a) b = Number(String(a).split('').reverse().join('')) || b;
      if (b < 100) b = a + 1;
      const sign = a > b ? '>' : a < b ? '<' : '=';
      return { text: 'Which sign goes in the box?', big: `${a}  ☐  ${b}`, answer: choice(r, sign, ['<', '>', '=']), steps: [`Compare hundreds first, then tens, then ones.`, `${a} ${sign} ${b}`] };
    },
  },
  {
    id: 'g2-skip', grade: '2', strand: 'Patterns', title: 'Skip counting', sample: '5, 10, 15, …',
    gen: (r, lv) => {
      const step = pick(r, lv ? [5, 10, 100, 25] : [2, 5, 10]);
      const start = step * int(r, 0, 10);
      const seq = [0, 1, 2, 3].map((i) => start + i * step);
      return num(start + 4 * step, [`Each number is ${step} more than the last.`, `${seq[3]} + ${step} = ${start + 4 * step}`], 'What comes next?', `${seq.join(', ')}, ?`);
    },
  },
  {
    id: 'g2-evenodd', grade: '2', strand: 'Patterns', title: 'Even and odd', sample: '17: even or odd?',
    gen: (r, lv) => {
      const n = int(r, 1, lv ? 999 : 30);
      const even = n % 2 === 0;
      return { text: 'Is this number even or odd?', big: show(n), answer: choice(r, even ? 'Even' : 'Odd', ['Even', 'Odd']), steps: [`Look at the ones digit: ${n % 10}.`, `${even ? '0, 2, 4, 6, 8 mean even.' : '1, 3, 5, 7, 9 mean odd.'}`, even ? 'Even' : 'Odd'] };
    },
  },
  {
    id: 'g2-time', grade: '2', strand: 'Time and money', title: 'Tell time to 5 minutes', sample: '🕒 3:25',
    gen: (r, lv) => {
      const h = int(r, 1, 12);
      const m = lv === 0 ? pick(r, [0, 30]) : 5 * int(r, 0, 11);
      const t = `${h}:${String(m).padStart(2, '0')}`;
      const wrong = [`${(h % 12) + 1}:${String(m).padStart(2, '0')}`, `${h}:${String((m + 15) % 60).padStart(2, '0')}`, `${m / 5 || 12}:${String(h * 5 % 60).padStart(2, '0')}`];
      return { text: 'What time does the clock show?', visual: { kind: 'clock', h, m }, answer: choice(r, t, wrong), steps: [`The short hand points to the hour: ${h}.`, m === 0 ? 'The long hand points straight up to 12: 0 minutes.' : `The long hand: count by 5s to ${m} minutes.`, t] };
    },
  },
  {
    id: 'g2-coins', grade: '2', strand: 'Time and money', title: 'Count ember coins', sample: '🔥10 + 🔥5',
    gen: (r, lv) => {
      const kinds = [25, 10, 5, 1];
      const counts = kinds.map(() => int(r, 0, lv ? 4 : 2));
      if (!counts.some((c) => c > 0)) counts[1] = 2;
      const total = counts.reduce((s, c, i) => s + c * kinds[i], 0);
      const list = counts.map((c, i) => (c ? `${c} × ${kinds[i]}` : '')).filter(Boolean).join(' + ');
      return num(total, [`Start with the biggest coins and count up.`, `${list} = ${total}`], 'Ember coins are worth 25, 10, 5 and 1. How much is this?', list);
    },
  },
  {
    id: 'g2-arrays', grade: '2', strand: 'Multiply and divide', title: 'Count arrays of eggs', sample: '3 rows of 4',
    gen: (r, lv) => {
      const rows = int(r, 2, lv ? 5 : 4);
      const cols = int(r, 2, 5);
      return num(rows * cols, [`${rows} rows of ${cols}.`, `${Array(rows).fill(cols).join(' + ')} = ${rows * cols}`], 'How many eggs in all?', undefined, { visual: { kind: 'dots', rows, cols } });
    },
  },
  {
    id: 'g2-graph', grade: '2', strand: 'Data', title: 'Read a bar graph', sample: 'Which has more?',
    gen: (r, lv) => {
      const labels = ['Red', 'Blue', 'Green', 'Gold'];
      const values = labels.map(() => int(r, 1, 10));
      const i = int(r, 0, 3);
      let j = int(r, 0, 3);
      if (j === i) j = (i + 1) % 4;
      // "How many more" needs two bars that differ.
      if (lv && values[i] === values[j]) values[j] += values[j] === 10 ? -1 : 1;
      const vis = { kind: 'bars' as const, labels, values, step: 1 };
      if (lv === 0) return num(values[i], [`Find the ${labels[i]} bar and read across to the number.`, `${values[i]}`], `How many dragons like ${labels[i]}?`, undefined, { visual: vis });
      const diff = Math.abs(values[i] - values[j]);
      return num(diff, [`${labels[i]}: ${values[i]}. ${labels[j]}: ${values[j]}.`, `${Math.max(values[i], values[j])} − ${Math.min(values[i], values[j])} = ${diff}`], `How many more dragons like ${values[i] >= values[j] ? labels[i] : labels[j]} than ${values[i] >= values[j] ? labels[j] : labels[i]}?`, undefined, { visual: vis });
    },
  },
  {
    id: 'g2-length', grade: '2', strand: 'Measurement', title: 'Length story problems', sample: '45 cm − 18 cm',
    gen: (r, lv) => {
      const a = int(r, 20, lv ? 99 : 50);
      const b = int(r, 5, a - 5);
      return r() < 0.5
        ? num(a + b, [`Put the two lengths together: add.`, `${a} + ${b} = ${a + b}`], `A tail is ${a} cm long and grows ${b} cm. How long is it now, in cm?`)
        : num(a - b, [`How much longer means take away.`, `${a} − ${b} = ${a - b}`], `One wing is ${a} cm long. Another is ${b} cm. How many cm longer is the first wing?`);
    },
  },
];
