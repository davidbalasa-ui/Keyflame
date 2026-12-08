// Grade 3 skills: times and sharing, rounding, fractions as parts, area and perimeter, time.

import { choice, count, fracText, int, pick, show } from './num';
import type { MathSkill, Problem } from './types';

const num = (value: number, steps: string[], text: string, big?: string, extra: Partial<Problem> = {}): Problem => ({ text, big, answer: { kind: 'num', value }, steps, ...extra });

export const GRADE3: MathSkill[] = [
  {
    id: 'g3-mult', grade: '3', strand: 'Multiply and divide', title: 'Times tables to 10', sample: '7 × 8',
    gen: (r, lv) => {
      const a = int(r, lv ? 3 : 1, lv === 2 ? 12 : 10);
      const b = int(r, 2, 10);
      return num(a * b, [`${count(a, 'group')} of ${b}.`, `${a} × ${b} = ${a * b}`], 'Multiply.', `${a} × ${b}`);
    },
  },
  {
    id: 'g3-div', grade: '3', strand: 'Multiply and divide', title: 'Sharing (divide) to 100', sample: '42 ÷ 6',
    gen: (r, lv) => {
      const b = int(r, 2, lv ? 10 : 5);
      const q = int(r, 1, 10);
      return num(q, [`Think: what times ${b} makes ${b * q}?`, `${q} × ${b} = ${b * q}, so ${b * q} ÷ ${b} = ${q}`], 'Divide.', `${b * q} ÷ ${b}`);
    },
  },
  {
    id: 'g3-missing', grade: '3', strand: 'Multiply and divide', title: 'Missing factor', sample: '? × 6 = 42',
    gen: (r) => {
      const a = int(r, 2, 10);
      const b = int(r, 2, 10);
      return num(a, [`Divide: ${a * b} ÷ ${b}.`, `${a}`], 'What number goes in the box?', `☐ × ${b} = ${a * b}`);
    },
  },
  {
    id: 'g3-x10', grade: '3', strand: 'Multiply and divide', title: 'Multiply by tens', sample: '4 × 30',
    gen: (r) => {
      const a = int(r, 2, 9);
      const b = 10 * int(r, 2, 9);
      return num(a * b, [`${a} × ${b / 10} = ${(a * b) / 10}.`, `Then times 10: ${a * b}`], 'Multiply.', `${a} × ${b}`);
    },
  },
  {
    id: 'g3-word', grade: '3', strand: 'Multiply and divide', title: 'Times and share stories', sample: 'eggs in each nest',
    gen: (r, lv) => {
      const a = int(r, 2, 9);
      const b = int(r, 2, 9);
      if (r() < 0.5) return num(a * b, [`Equal groups: multiply.`, `${a} × ${b} = ${a * b}`], `There are ${a} nests with ${b} eggs in each. How many eggs in all?`);
      const extra = lv === 2 ? int(r, 1, 9) : 0;
      if (extra) return num(a * b + extra, [`${a} × ${b} = ${a * b}.`, `Then add ${extra}: ${a * b + extra}`], `${a} dragons each carry ${b} logs. Then they find ${extra} more. How many logs in all?`);
      return num(b, [`Share equally: divide.`, `${a * b} ÷ ${a} = ${b}`], `${a * b} gems are shared equally by ${a} dragons. How many gems does each get?`);
    },
  },
  {
    id: 'g3-round', grade: '3', strand: 'Place value', title: 'Round to 10 or 100', sample: '467 → 470',
    gen: (r, lv) => {
      const n = int(r, lv ? 101 : 11, lv ? 999 : 99);
      const to = lv && r() < 0.5 ? 100 : 10;
      const out = Math.round(n / to) * to;
      return num(out, [`Look at the digit after the ${to === 10 ? 'tens' : 'hundreds'}: 5 or more rounds up.`, `${n} rounds to ${out}`], `Round to the nearest ${to}.`, show(n));
    },
  },
  {
    id: 'g3-addsub', grade: '3', strand: 'Add and subtract', title: 'Add and take away to 1000', sample: '508 − 279',
    gen: (r) => {
      const a = int(r, 300, 999);
      const b = int(r, 100, a - 1);
      if (r() < 0.5) return num(a - b, [`Borrow across zeros if you need to.`, `${a} − ${b} = ${a - b}`], 'Take away.', `${a} − ${b}`);
      // b can be up to 998 for take-away; keep the sum within 1000 here.
      const b2 = Math.min(b, 899);
      const c = int(r, 100, 999 - b2);
      return num(b2 + c, [`Add ones, tens, hundreds, carrying when needed.`, `${b2} + ${c} = ${b2 + c}`], 'Add.', `${b2} + ${c}`);
    },
  },
  {
    id: 'g3-frac-name', grade: '3', strand: 'Fractions', title: 'Name the fraction', sample: '3/4 shaded',
    gen: (r) => {
      const d = pick(r, [2, 3, 4, 6, 8]);
      const n = int(r, 1, d - 1);
      return { text: 'What fraction is shaded? Type it like 3/4.', visual: { kind: 'fracBar', parts: d, shaded: n }, answer: { kind: 'frac', n, d, keys: ['/'] }, steps: [`The bar has ${d} equal parts. ${n} are shaded.`, `${n}/${d}`] };
    },
  },
  {
    id: 'g3-frac-line', grade: '3', strand: 'Fractions', title: 'Fractions on a number line', sample: '1/4 … 3/4',
    gen: (r) => {
      const d = pick(r, [2, 3, 4, 6, 8]);
      const n = int(r, 1, d - 1);
      return { text: 'What fraction is at the dot? Type it like 1/4.', visual: { kind: 'numberLine', min: 0, max: 1, step: 1 / d, mark: n / d }, answer: { kind: 'frac', n, d, keys: ['/'] }, steps: [`From 0 to 1 is cut into ${d} equal jumps.`, `The dot is ${count(n, 'jump')} along: ${n}/${d}`] };
    },
  },
  {
    id: 'g3-frac-compare', grade: '3', strand: 'Fractions', title: 'Compare fractions', sample: '2/6 ? 5/6',
    gen: (r) => {
      const same = r() < 0.5;
      let a: [number, number], b: [number, number];
      if (same) {
        const d = pick(r, [3, 4, 5, 6, 8]);
        a = [int(r, 1, d - 1), d];
        b = [int(r, 1, d - 1), d];
      } else {
        const n = int(r, 1, 3);
        a = [n, pick(r, [2, 3, 4, 6, 8].filter((x) => x > n))];
        b = [n, pick(r, [2, 3, 4, 6, 8].filter((x) => x > n))];
      }
      const va = a[0] / a[1];
      const vb = b[0] / b[1];
      const sign = va > vb ? '>' : va < vb ? '<' : '=';
      return { text: 'Which sign goes in the box?', big: `${fracText(...a)}  ☐  ${fracText(...b)}`, answer: choice(r, sign, ['<', '>', '=']), steps: [sign === '=' ? 'Same top and same bottom: the same amount.' : same ? 'Same bottom number: more parts is bigger.' : 'Same top number: smaller parts (bigger bottom number) means less.', `${fracText(...a)} ${sign} ${fracText(...b)}`] };
    },
  },
  {
    id: 'g3-frac-equiv', grade: '3', strand: 'Fractions', title: 'Equal fractions', sample: '1/2 = ?/4',
    gen: (r) => {
      const d = pick(r, [2, 3, 4]);
      const n = int(r, 1, d - 1);
      const k = pick(r, [2, 3, 4]);
      return num(n * k, [`The bottom number was multiplied by ${k}.`, `Do the same to the top: ${n} × ${k} = ${n * k}`], 'What number goes in the box?', `${n}/${d} = ☐/${d * k}`);
    },
  },
  {
    id: 'g3-area', grade: '3', strand: 'Measurement', title: 'Area of rectangles', sample: '4 × 6 squares',
    gen: (r, lv) => {
      const w = int(r, 2, lv ? 12 : 6);
      const h = int(r, 2, lv ? 9 : 5);
      return num(w * h, [`Area = rows × columns.`, `${w} × ${h} = ${w * h} square units`], 'What is the area, in square units?', undefined, { visual: { kind: 'rect', w, h, grid: lv === 0 } });
    },
  },
  {
    id: 'g3-perim', grade: '3', strand: 'Measurement', title: 'Perimeter', sample: 'around the edge',
    gen: (r, lv) => {
      const w = int(r, 2, lv ? 20 : 9);
      const h = int(r, 2, lv ? 15 : 8);
      if (lv === 2) {
        const p = 2 * (w + h);
        return num(h, [`Perimeter = 2 × (length + width).`, `${p} ÷ 2 = ${w + h}, then ${w + h} − ${w} = ${h}`], `A rectangle has a perimeter of ${p} m. One side is ${w} m. How long is the other side, in m?`);
      }
      return num(2 * (w + h), [`Add all four sides.`, `${w} + ${h} + ${w} + ${h} = ${2 * (w + h)}`], 'What is the perimeter, in m?', undefined, { visual: { kind: 'rect', w, h, unit: 'm' } });
    },
  },
  {
    id: 'g3-time', grade: '3', strand: 'Time and money', title: 'Time to the minute and time passed', sample: '2:47',
    gen: (r, lv) => {
      const h = int(r, 1, 11);
      const m = int(r, 0, 59);
      if (lv === 0) {
        const t = `${h}:${String(m).padStart(2, '0')}`;
        return { text: 'What time does the clock show?', visual: { kind: 'clock', h, m }, answer: choice(r, t, [`${h}:${String((m + 5) % 60).padStart(2, '0')}`, `${(h % 12) + 1}:${String(m).padStart(2, '0')}`, `${h}:${String((m + 50) % 60).padStart(2, '0')}`]), steps: ['Short hand: hour. Long hand: count minutes by 5s, then 1s.', t] };
      }
      const add = 5 * int(r, 3, lv === 2 ? 30 : 11);
      const m0 = 5 * int(r, 0, 11);
      const total = h * 60 + m0 + add;
      const end = `${((Math.floor(total / 60) - 1) % 12) + 1}:${String(total % 60).padStart(2, '0')}`;
      return num(add, [`Count on from ${h}:${String(m0).padStart(2, '0')} to ${end}.`, `${add} minutes`], `A flight starts at ${h}:${String(m0).padStart(2, '0')} and ends at ${end}. How many minutes long is it?`);
    },
  },
  {
    id: 'g3-graph', grade: '3', strand: 'Data', title: 'Scaled bar graphs', sample: 'each line = 5',
    gen: (r) => {
      const step = pick(r, [2, 5, 10]);
      const labels = ['Mon', 'Tue', 'Wed', 'Thu'];
      const values = labels.map(() => step * int(r, 1, 8));
      const i = int(r, 0, 3);
      const j = (i + int(r, 1, 3)) % 4;
      const total = values[i] + values[j];
      return num(total, [`${labels[i]}: ${values[i]}. ${labels[j]}: ${values[j]}.`, `${values[i]} + ${values[j]} = ${total}`], `How many flights on ${labels[i]} and ${labels[j]} together?`, undefined, { visual: { kind: 'bars', labels, values, step } });
    },
  },
  {
    id: 'g3-twostep', grade: '3', strand: 'Add and subtract', title: 'Two-step stories', sample: 'buy, then share',
    gen: (r) => {
      const a = int(r, 3, 9);
      const b = int(r, 2, 9);
      const c = int(r, 2, a * b - 1);
      return num(a * b - c, [`First: ${a} × ${b} = ${a * b}.`, `Then: ${a * b} − ${c} = ${a * b - c}`], `A dragon stacks ${a} piles of ${b} stones. ${c} stones roll away. How many are left?`);
    },
  },
];
