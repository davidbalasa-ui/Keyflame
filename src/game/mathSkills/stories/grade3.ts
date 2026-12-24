// Grade 3 dragon stories.

import { choice, columnSteps, fracText, int, pick, show } from '../num';
import type { Problem } from '../types';
import type { Story } from './world';

const num = (value: number, steps: string[], text: string, extra: Partial<Problem> = {}): Problem => ({ text, answer: { kind: 'num', value }, steps, ...extra });
const clock = (h: number, m: number): string => `${h}:${String(m).padStart(2, '0')}`;

export const STORIES3: Record<string, Story> = {
  'g3-mult': (r, lv, c) => {
    const a = int(r, 2, lv ? 6 : 4);
    const b = int(r, 2, lv === 2 ? 10 : 6);
    return num(a * b, [`${a} meteors, ${b} ${c.w.shots} each: ${a} groups of ${b}.`, `Count by ${b}s: ${Array.from({ length: a }, (_, i) => b * (i + 1)).join(', ')}.`, `${a} × ${b} = ${a * b}`], `${a} meteors are coming! Each one takes ${b} ${c.w.shots} to break.\nHow many ${c.w.shots} must ${c.name} fire?`, { visual: { kind: 'meteors', count: a, shots: b } });
  },
  'g3-div': (r, lv, c) => {
    const k = int(r, 2, lv ? 6 : 4);
    const q = int(r, 2, lv === 2 ? 9 : 5);
    return num(q, [`Deal the ${c.w.embers} one at a time into the ${k} nests until none are left.`, `Each nest gets ${q}, because ${q} × ${k} = ${k * q}.`, `${k * q} ÷ ${k} = ${q}`], `${c.Name} shares ${k * q} ${c.w.embers} fairly into ${k} nests.\nHow many go in each nest?`, { visual: { kind: 'nests', nests: k, total: k * q }, model: { kind: 'nests', nests: k, total: k * q, each: q } });
  },
  'g3-missing': (r, _lv, c) => {
    const a = int(r, 2, 10);
    const b = int(r, 2, 10);
    return { text: `Every meteor takes ${b} ${c.w.shots}. ${c.Name} fired ${a * b} ${c.w.shots} and broke every meteor.\nHow many meteors were there?`, big: `☐ × ${b} = ${a * b}`, answer: { kind: 'num', value: a }, steps: [`Count by ${b}s until you reach ${a * b}, or divide.`, `${a * b} ÷ ${b} = ${a}`, `${a} meteors`] };
  },
  'g3-x10': (r, _lv, c) => {
    const a = int(r, 2, 9);
    const b = 10 * int(r, 2, 9);
    return num(a * b, [`${a} × ${b / 10} = ${(a * b) / 10}.`, `Then times 10: ${a * b}`], `${c.Name} makes ${a} trips. Each trip carries ${b} ${c.w.embers} home.\nHow many ${c.w.embers} in all?`);
  },
  'g3-word': (r, lv, c) => {
    const a = int(r, 2, 9);
    const b = int(r, 2, 9);
    if (r() < 0.5) return num(a * b, [`Equal groups: multiply.`, `${a} × ${b} = ${a * b}`], `${c.Name} visits ${a} nests with ${b} eggs in each.\nHow many eggs in all?`);
    const extra = lv === 2 ? int(r, 1, 9) : 0;
    if (extra) return num(a * b + extra, [`${a} × ${b} = ${a * b}.`, `Then add ${extra}: ${a * b + extra}`], `${c.Name} carries ${b} ${c.w.logs} on each of ${a} trips, then finds ${extra} more.\nHow many ${c.w.logs} in all?`);
    return num(b, [`Share equally: divide.`, `${a * b} ÷ ${a} = ${b}`], `${c.Name} shares ${a * b} ${c.w.gems} equally among ${a} baby dragons.\nHow many does each get?`);
  },
  'g3-round': (r, lv, c) => {
    const n = int(r, lv ? 101 : 11, lv ? 999 : 99);
    const to = lv && r() < 0.5 ? 100 : 10;
    const out = Math.round(n / to) * to;
    return { text: `${c.Name} counts ${show(n)} ${c.w.friends} in ${c.w.home}.\nAbout how many, to the nearest ${to}?`, answer: { kind: 'num', value: out }, steps: [`Look at the digit after the ${to === 10 ? 'tens' : 'hundreds'}: 5 or more rounds up.`, `${n} rounds to ${out}`] };
  },
  'g3-addsub': (r, _lv, c) => {
    const a = int(r, 300, 999);
    const b = int(r, 100, a - 1);
    if (r() < 0.5) return num(a - b, [...columnSteps(a, b, '−'), `${a} − ${b} = ${a - b}`], `${c.Name} has ${a} ${c.w.embers} and trades ${b} for a saddle.\nHow many are left?`, { visual: { kind: 'hoard', a, b, op: '−' } });
    // Keep the sum within 999: b can be up to 998 above, so the added cave stays in range.
    const b2 = Math.min(b, 899);
    const d = int(r, 100, 999 - b2);
    return num(b2 + d, [...columnSteps(b2, d, '+'), `${b2} + ${d} = ${b2 + d}`], `${c.Name} has ${b2} ${c.w.gems} and finds a cave with ${d} more.\nHow many now?`, { visual: { kind: 'hoard', a: b2, b: d, op: '+' } });
  },
  'g3-frac-name': (r, _lv, c) => {
    const d = pick(r, [2, 3, 4, 6, 8]);
    const n = int(r, 1, d - 1);
    return { text: `A ${c.w.pie} is cut into ${d} equal slices. ${c.Name} eats ${n}.\nWhat fraction did ${c.name} eat? Type it like 3/4.`, visual: { kind: 'fracBar', parts: d, shaded: n }, answer: { kind: 'frac', n, d, keys: ['/'] }, steps: [`${d} equal slices, so each slice is 1/${d}.`, `${n} ${n === 1 ? 'slice' : 'slices'} eaten: ${n}/${d}`] };
  },
  'g3-frac-line': (r, _lv, c) => {
    const d = pick(r, [2, 3, 4, 6, 8]);
    const n = int(r, 1, d - 1);
    return { text: `${c.Name} flies from the nest (0) to the lake (1). The dot shows where ${c.name} is.\nWhat fraction of the way? Type it like 1/4.`, visual: { kind: 'numberLine', min: 0, max: 1, step: 1 / d, mark: n / d }, answer: { kind: 'frac', n, d, keys: ['/'] }, steps: [`The trip is cut into ${d} equal jumps.`, `The dot is ${n} ${n === 1 ? 'jump' : 'jumps'} along: ${n}/${d}`] };
  },
  'g3-frac-compare': (r, _lv, c) => {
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
    const sign = a[0] / a[1] > b[0] / b[1] ? '>' : a[0] / a[1] < b[0] / b[1] ? '<' : '=';
    return { text: `${c.Name} eats ${fracText(...a)} of a ${c.w.pie}. A friend eats ${fracText(...b)} of the same size pie.\nWhich sign goes in the box?`, big: `${fracText(...a)}  ☐  ${fracText(...b)}`, answer: choice(r, sign, ['<', '>', '=']), steps: [same ? 'Same size slices: more slices is more pie.' : 'Same number of slices: a pie cut into fewer slices has bigger ones.', `${fracText(...a)} ${sign} ${fracText(...b)}`] };
  },
  'g3-frac-equiv': (r, _lv, c) => {
    const d = pick(r, [2, 3, 4]);
    const n = int(r, 1, d - 1);
    const k = pick(r, [2, 3, 4]);
    return { text: `${c.Name} eats ${n}/${d} of a ${c.w.pie}. The next pie is cut into ${d * k} slices.\nHow many slices is the same amount?`, big: `${n}/${d} = ☐/${d * k}`, visual: { kind: 'fracBar', parts: d * k, shaded: n * k }, answer: { kind: 'num', value: n * k }, steps: [`Each slice was cut into ${k}, so the bottom is ${d} × ${k}.`, `Do the same to the top: ${n} × ${k} = ${n * k}`] };
  },
  'g3-area': (r, lv, c) => {
    const w = int(r, 2, lv ? 12 : 6);
    const h = int(r, 2, lv ? 9 : 5);
    return num(w * h, [`Rows × squares in each row.`, `${w} × ${h} = ${w * h} square meters`], `${c.Name} lays ${c.w.logs} for a new nest, ${w} m by ${h} m.\nHow many square meters of floor?`, { visual: { kind: 'logRect', w, h, unit: 'm', grid: lv === 0 } });
  },
  'g3-perim': (r, lv, c) => {
    if (lv === 0 || r() < 0.4) {
      const sides = int(r, 3, 6);
      const len = int(r, 2, lv ? 12 : 6);
      return num(sides * len, [`${sides} logs, each ${len} m. Add them all, or multiply.`, `${sides} × ${len} = ${sides * len} m`], `${c.Name} builds a nest from ${sides} ${c.w.logs}, each ${len} m long.\nHow far is it all the way around, in m?`, { visual: { kind: 'logs', sides, len, unit: 'm' } });
    }
    const w = int(r, 2, 20);
    const h = int(r, 2, 15);
    if (lv === 2) {
      const p = 2 * (w + h);
      return num(h, [`Halfway around is one long side plus one short side: ${p} ÷ 2 = ${w + h}.`, `${w + h} − ${w} = ${h} m`], `${c.Name}'s nest wall is ${p} m all the way around. One side is ${w} m.\nHow long is the other side, in m?`, { visual: { kind: 'logRect', w: h, h: w, unit: 'm', hideW: true } });
    }
    return num(2 * (w + h), [`Add all four sides.`, `${w} + ${h} + ${w} + ${h} = ${2 * (w + h)} m`], `${c.Name} builds a nest ${w} m long and ${h} m wide.\nHow many meters of ${c.w.logs} go all the way around?`, { visual: { kind: 'logRect', w, h, unit: 'm' } });
  },
  'g3-time': (r, lv, c) => {
    const h = int(r, 1, 11);
    const m = int(r, 0, 59);
    if (lv === 0) {
      const t = clock(h, m);
      return { text: `${c.Name} lands back home at this time.\nWhat time is it?`, visual: { kind: 'clock', h, m }, answer: choice(r, t, [clock(h, (m + 5) % 60), clock((h % 12) + 1, m), clock(h, Math.max(0, m - 10))]), steps: ['Short hand: hour. Long hand: count minutes by 5s, then 1s.', t] };
    }
    const add = 5 * int(r, 3, lv === 2 ? 30 : 11);
    const m0 = 5 * int(r, 0, 11);
    const total = h * 60 + m0 + add;
    const end = clock(((Math.floor(total / 60) - 1) % 12) + 1, total % 60);
    return num(add, [`Count on from ${clock(h, m0)} to ${end}.`, `${add} minutes`], `${c.Name} leaves ${c.w.home} at ${clock(h, m0)} and lands at ${end}.\nHow many minutes was the flight?`);
  },
  'g3-graph': (r, _lv, c) => {
    const step = pick(r, [2, 5, 10]);
    const labels = ['Mon', 'Tue', 'Wed', 'Thu'];
    const values = labels.map(() => step * int(r, 1, 8));
    const i = int(r, 0, 3);
    const j = (i + int(r, 1, 3)) % 4;
    return num(values[i] + values[j], [`${labels[i]}: ${values[i]}. ${labels[j]}: ${values[j]}.`, `${values[i]} + ${values[j]} = ${values[i] + values[j]}`], `The graph shows how many ${c.w.gems} ${c.name} found each day.\nHow many on ${labels[i]} and ${labels[j]} together?`, { visual: { kind: 'bars', labels, values, step } });
  },
  'g3-twostep': (r, _lv, c) => {
    const a = int(r, 3, 9);
    const b = int(r, 2, 9);
    const d = int(r, 2, a * b - 1);
    return num(a * b - d, [`First: ${a} × ${b} = ${a * b}.`, `Then: ${a * b} − ${d} = ${a * b - d}`], `${c.Name} stacks ${a} piles of ${b} ${c.w.logs}. ${d} roll away down the hill.\nHow many are left?`);
  },
};
