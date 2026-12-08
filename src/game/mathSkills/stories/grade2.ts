// Grade 2 dragon stories. Same number ranges as the grade 2 skills, told in the dragon's world.

import { choice, columnSteps, int, pick, show } from '../num';
import type { Problem } from '../types';
import type { Story } from './world';

const num = (value: number, steps: string[], text: string, extra: Partial<Problem> = {}): Problem => ({ text, answer: { kind: 'num', value }, steps, ...extra });

const add = (a: number, b: number, what: string): string[] => [...columnSteps(a, b, '+'), `${a} + ${b} = ${a + b} ${what}`];
const sub = (a: number, b: number, what: string): string[] => [...columnSteps(a, b, '−'), `${a} − ${b} = ${a - b} ${a - b === 1 ? what.replace(/s$/, '') : what}`];

export const STORIES2: Record<string, Story> = {
  'g2-add-1d': (r, lv, c) => {
    const a = int(r, 10, lv ? 95 : 60);
    const b = int(r, 2, 9);
    return num(a + b, add(a, b, c.w.gems), `${c.Name} has ${a} ${c.w.gems} and finds ${b} more.\nHow many ${c.w.gems} now?`, { visual: { kind: 'hoard', a, b, op: '+' } });
  },
  'g2-add-2d': (r, lv, c) => {
    let a = int(r, 11, 69);
    let b = int(r, 11, 99 - a);
    if (lv === 0) while ((a % 10) + (b % 10) >= 10) [a, b] = [int(r, 11, 69), int(r, 11, 30)];
    return num(a + b, add(a, b, c.w.gems), `${c.Name} has ${a} ${c.w.gems} in the hoard and brings home ${b} more.\nHow many ${c.w.gems} in the hoard now?`, { visual: { kind: 'hoard', a, b, op: '+' } });
  },
  'g2-sub-2d': (r, lv, c) => {
    const a = int(r, 30, 99);
    let b = int(r, 11, a - 5);
    if (lv === 0) while (a % 10 < b % 10) b = int(r, 10, a - 1);
    return num(a - b, sub(a, b, c.w.embers), `${c.Name} has ${a} ${c.w.embers} and gives ${b} to the baby dragons.\nHow many ${c.w.embers} are left?`, { visual: { kind: 'hoard', a, b, op: '−' } });
  },
  'g2-add3': (r, lv, c) => {
    const top = lv ? 30 : 10;
    const [a, b, d] = [int(r, 2, top), int(r, 2, top), int(r, 2, top)];
    return num(a + b + d, [`Add two days first, then the third.`, `${a} + ${b} = ${a + b}, then + ${d}.`, `${a + b + d} ${c.w.gems}`], `${c.Name} finds ${a} ${c.w.gems} on Monday, ${b} on Tuesday and ${d} on Wednesday.\nHow many in all?`);
  },
  'g2-add-3d': (r, lv, c) => {
    const a = int(r, 100, lv === 2 ? 699 : 499);
    const b = int(r, lv ? 100 : 10, 999 - a);
    return num(a + b, add(a, b, c.w.gems), `${c.Name}'s hoard has ${a} ${c.w.gems}. A big find adds ${b} more.\nHow many now?`, { visual: { kind: 'hoard', a, b, op: '+' } });
  },
  'g2-sub-3d': (r, lv, c) => {
    const a = int(r, 200, 999);
    const b = int(r, lv ? 100 : 10, a - 1);
    return num(a - b, sub(a, b, c.w.embers), `${c.Name} stored ${a} ${c.w.embers} for winter and has used ${b}.\nHow many are left?`, { visual: { kind: 'hoard', a, b, op: '−' } });
  },
  'g2-word': (r, lv, c) => {
    const a = int(r, 12, lv ? 90 : 40);
    const b = int(r, 5, lv ? 60 : 25);
    if (r() < 0.5) return num(a + b, [`"In all" means put together: add.`, `${a} + ${b} = ${a + b}`], `${c.Name} sees ${a} ${c.w.friends} in the morning and ${b} more after lunch.\nHow many ${c.w.friends} in all?`);
    return num(a, [`"How many are left" means take away.`, `${a + b} − ${b} = ${a}`], `${c.Name}'s nest has ${a + b} ${c.w.embers}. The ${c.w.friends} borrow ${b}.\nHow many are left?`);
  },
  'g2-pv': (r, lv, c) => {
    const h = int(r, 1, 9);
    const t = int(r, 0, 9);
    const o = int(r, 0, 9);
    const n = h * 100 + t * 10 + o;
    if (lv === 0) return num(n, [`${h} ${h === 1 ? 'chest' : 'chests'} of 100 = ${h * 100}. ${t} ${t === 1 ? 'pouch' : 'pouches'} of 10 = ${t * 10}. ${o} single = ${o}.`, `${h * 100} + ${t * 10} + ${o} = ${n}`], `${c.Name} keeps ${c.w.gems} in chests of 100 and pouches of 10.\nHow many ${c.w.gems} are here?`, { visual: { kind: 'hoard', a: n } });
    const place = pick(r, ['hundreds', 'tens', 'ones'] as const);
    const digit = place === 'hundreds' ? h : place === 'tens' ? t : o;
    return num(digit, [`${n} is ${h} ${h === 1 ? 'chest' : 'chests'}, ${t} ${t === 1 ? 'pouch' : 'pouches'} and ${o} single.`, `${digit}`], `${c.Name} has ${show(n)} ${c.w.gems}.\nWhat digit is in the ${place} place?`);
  },
  'g2-compare': (r, _lv, c) => {
    const a = int(r, 100, 999);
    let b = r() < 0.15 ? a : int(r, 100, 999);
    if (r() < 0.5 && b !== a) b = Number(String(a).split('').reverse().join('')) || b;
    if (b < 100) b = a + 1;
    const sign = a > b ? '>' : a < b ? '<' : '=';
    return { text: `${c.Name} has ${a} ${c.w.gems}. A friend has ${b}.\nWhich sign goes in the box?`, big: `${a}  ☐  ${b}`, answer: choice(r, sign, ['<', '>', '=']), steps: [`Compare the hundreds first, then tens, then ones.`, `${a} ${sign} ${b}`] };
  },
  'g2-skip': (r, lv, c) => {
    const step = pick(r, lv ? [5, 10, 100, 25] : [2, 5, 10]);
    const start = step * int(r, 0, 10);
    const seq = [0, 1, 2, 3].map((i) => start + i * step);
    return { text: `${c.Name} counts ${c.w.gems} in piles of ${step}.\nWhat number comes next?`, big: `${seq.join(', ')}, ?`, answer: { kind: 'num', value: start + 4 * step }, steps: [`Each pile adds ${step}.`, `${seq[3]} + ${step} = ${start + 4 * step}`] };
  },
  'g2-evenodd': (r, lv, c) => {
    const n = int(r, 2, lv ? 999 : 30);
    const even = n % 2 === 0;
    return { text: `${c.Name} has ${n} ${c.w.embers} to share between 2 baby dragons.\nIs ${n} even or odd?`, answer: choice(r, even ? 'Even' : 'Odd', ['Even', 'Odd']), steps: [`Even numbers share into 2 equal piles with none left. Look at the ones digit: ${n % 10}.`, even ? '0, 2, 4, 6, 8 mean even.' : '1, 3, 5, 7, 9 mean odd: one is left over.', even ? 'Even' : 'Odd'] };
  },
  'g2-time': (r, lv, c) => {
    const h = int(r, 1, 12);
    const m = lv === 0 ? pick(r, [0, 30]) : 5 * int(r, 0, 11);
    const t = `${h}:${String(m).padStart(2, '0')}`;
    const wrong = [`${(h % 12) + 1}:${String(m).padStart(2, '0')}`, `${h}:${String((m + 15) % 60).padStart(2, '0')}`, `${m / 5 || 12}:${String((h * 5) % 60).padStart(2, '0')}`];
    return { text: `${c.Name} takes off from ${c.w.home} at this time.\nWhat time is it?`, visual: { kind: 'clock', h, m }, answer: choice(r, t, wrong), steps: [`The short hand points to the hour: ${h}.`, `The long hand: count by 5s to ${m} minutes.`, t] };
  },
  'g2-coins': (r, lv, c) => {
    const kinds = [25, 10, 5, 1];
    const counts = kinds.map(() => int(r, 0, lv ? 4 : 2));
    if (!counts.some((x) => x > 0)) counts[1] = 2;
    const total = counts.reduce((s, x, i) => s + x * kinds[i], 0);
    const list = counts.map((x, i) => (x ? `${x} × ${kinds[i]}` : '')).filter(Boolean).join(' + ');
    return { text: `${c.Name} pays with ember coins worth 25, 10, 5 and 1.\nHow much is this?`, big: list, answer: { kind: 'num', value: total }, steps: [`Start with the biggest coins and count up.`, `${list} = ${total}`] };
  },
  'g2-arrays': (r, lv, c) => {
    const rows = int(r, 2, lv ? 5 : 4);
    const cols = int(r, 2, 5);
    return num(rows * cols, [`${rows} rows of ${cols} eggs.`, `${Array(rows).fill(cols).join(' + ')} = ${rows * cols}`], `${c.Name} keeps the nest's eggs warm. They sit in ${rows} rows of ${cols}.\nHow many eggs in all?`, { visual: { kind: 'dots', rows, cols } });
  },
  'g2-graph': (r, lv, c) => {
    const labels = ['Red', 'Blue', 'Green', 'Gold'];
    const values = labels.map(() => int(r, 1, 10));
    const i = int(r, 0, 3);
    let j = int(r, 0, 3);
    if (j === i) j = (i + 1) % 4;
    if (lv && values[i] === values[j]) values[j] += values[j] === 10 ? -1 : 1;
    const visual = { kind: 'bars' as const, labels, values, step: 1 };
    if (lv === 0) return num(values[i], [`Find the ${labels[i]} bar and read across.`, `${values[i]}`], `${c.Name} asked the ${c.w.friends} their favorite color.\nHow many picked ${labels[i]}?`, { visual });
    const [hi, lo] = values[i] >= values[j] ? [i, j] : [j, i];
    return num(values[hi] - values[lo], [`${labels[hi]}: ${values[hi]}. ${labels[lo]}: ${values[lo]}.`, `${values[hi]} − ${values[lo]} = ${values[hi] - values[lo]}`], `${c.Name} asked the ${c.w.friends} their favorite color.\nHow many more picked ${labels[hi]} than ${labels[lo]}?`, { visual });
  },
  'g2-length': (r, lv, c) => {
    const a = int(r, 20, lv ? 99 : 50);
    const b = int(r, 5, a - 5);
    return r() < 0.5
      ? num(a + b, [`Growing longer means add.`, `${a} + ${b} = ${a + b} cm`], `${c.Name}'s tail is ${a} cm long. This year it grows ${b} cm.\nHow long is it now, in cm?`)
      : num(a - b, [`How much longer means take away.`, `${a} − ${b} = ${a - b} cm`], `${c.Name}'s wing is ${a} cm long. A baby dragon's wing is ${b} cm.\nHow many cm longer is ${c.name}'s wing?`);
  },
};
