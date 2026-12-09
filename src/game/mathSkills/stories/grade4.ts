// Grade 4 dragon stories.

import { choice, columnSteps, fracText, gcd, int, pick, show, simplify } from '../num';
import type { Problem } from '../types';
import type { Story } from './world';

const num = (value: number, steps: string[], text: string, extra: Partial<Problem> = {}): Problem => ({ text, answer: { kind: 'num', value }, steps, ...extra });
const factors = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1).filter((k) => n % k === 0);

export const STORIES4: Record<string, Story> = {
  'g4-addsub-big': (r, lv, c) => {
    const max = lv === 2 ? 999999 : lv ? 99999 : 9999;
    const a = int(r, Math.ceil(max / 10), max);
    const b = int(r, Math.ceil(max / 20), a - 1);
    return r() < 0.5
      ? num(a + b, [...columnSteps(a, b, '+'), `${show(a)} + ${show(b)} = ${show(a + b)}`], `${c.Name} flew ${show(a)} km last year and ${show(b)} km this year.\nHow many km in all?`)
      : num(a - b, [...columnSteps(a, b, '−'), `${show(a)} − ${show(b)} = ${show(a - b)}`], `The dragon library in ${c.w.home} has ${show(a)} scrolls. ${c.Name} has read ${show(b)}.\nHow many are left to read?`);
  },
  'g4-mult-1d': (r, lv, c) => {
    const a = int(r, lv ? 100 : 12, lv === 2 ? 9999 : lv ? 999 : 99);
    const b = int(r, 2, 9);
    const parts = String(a).split('').reverse().map((d, i) => Number(d) * 10 ** i).filter(Boolean).reverse();
    return num(a * b, [`Split ${show(a)}: ${parts.map(show).join(' + ')}.`, `Multiply each by ${b}: ${parts.map((x) => show(x * b)).join(' + ')}.`, `${show(a)} × ${b} = ${show(a * b)}`], `${c.Name} flies ${show(a)} km every day for ${b} days.\nHow far is that in all, in km?`);
  },
  'g4-mult-2d': (r, _lv, c) => {
    const a = int(r, 11, 99);
    const b = int(r, 11, 99);
    const t = Math.floor(b / 10) * 10;
    return num(a * b, [`Split ${b} into ${t} and ${b % 10}.`, `${a} × ${t} = ${a * t}. ${a} × ${b % 10} = ${a * (b % 10)}.`, `${a * t} + ${a * (b % 10)} = ${a * b}`], `${c.Name} clears a landing field ${a} m by ${b} m.\nHow many square meters is it?`, { visual: { kind: 'areaModel', w: a, h: b }, model: { kind: 'areaModel', w: a, h: b, products: true } });
  },
  'g4-div': (r, lv, c) => {
    const b = int(r, 2, 9);
    const q = int(r, lv ? 100 : 12, lv === 2 ? 999 : lv ? 499 : 99);
    return num(q, [`How many ${b}s fit into each place, left to right?`, `Check: ${q} × ${b} = ${show(b * q)}`, `${show(b * q)} ÷ ${b} = ${q}`], `${c.Name} packs ${show(b * q)} ${c.w.gems} into ${b} chests, the same in each.\nHow many go in each chest?`);
  },
  'g4-rem': (r, lv, c) => {
    const b = int(r, 2, 9);
    const q = int(r, 2, lv ? 99 : 12);
    const rem = int(r, 1, b - 1);
    const n = b * q + rem;
    const right = `${q} R${rem}`;
    const wrong = [`${q + 1} R${rem}`, `${q} R${rem === b - 1 ? rem - 1 : rem + 1}`, `${q > 2 ? q - 1 : q + 2} R${rem}`];
    return { text: `${c.Name} shares ${n} ${c.w.embers} into ${b} nests, the same in each. Some are left over.\nWhich answer is right?`, big: `${n} ÷ ${b}`, answer: choice(r, right, wrong), steps: [`${q} in each nest: ${q} × ${b} = ${q * b}.`, `${n} − ${q * b} = ${rem} left over.`, `${q} R${rem}`] };
  },
  'g4-factors': (r, lv, c) => {
    const n = int(r, 6, lv ? 100 : 40);
    const fs = factors(n);
    if (n <= 48 && r() < 0.5) return num(fs.length, [`Find pairs that multiply to ${n}: each pair is one way to make the rows.`, `${fs.join(', ')}`, `${fs.length} ways`], `${c.Name} lines up ${n} eggs in equal rows with none left over.\nHow many different row sizes work (1 row to ${n} rows)?`);
    const k = int(r, 2, 12);
    const yes = n % k === 0;
    return { text: `${c.Name} has ${n} ${c.w.gems}. Can ${c.name} share them equally into ${k} piles?`, answer: choice(r, yes ? 'Yes' : 'No', ['Yes', 'No']), steps: [`${n} ÷ ${k} = ${yes ? n / k : `${Math.floor(n / k)} R${n % k}`}.`, yes ? `No remainder, so yes: ${k} is a factor of ${n}.` : `Some are left over, so no: ${k} is not a factor of ${n}.`] };
  },
  'g4-prime': (r, _lv, c) => {
    const n = int(r, 2, 99);
    const prime = factors(n).length === 2;
    return { text: `${c.Name} wants to set ${n} eggs out in a rectangle with more than one row. If only one long row works, ${n} is prime.\nPrime or composite?`, answer: choice(r, prime ? 'Prime' : 'Composite', ['Prime', 'Composite']), steps: [`Factors of ${n}: ${factors(n).join(', ')}.`, prime ? 'Only 1 and itself: just one long row. Prime.' : 'It makes a rectangle with more rows. Composite.'] };
  },
  'g4-round-big': (r, _lv, c) => {
    const n = int(r, 1000, 999999);
    const to = pick(r, [10, 100, 1000, 10000].filter((x) => x * 10 <= n));
    const out = Math.round(n / to) * to;
    return num(out, [`Look at the digit just right of the ${show(to)}s place.`, `5 or more rounds up.`, show(out)], `${c.Name} counts ${show(n)} ${c.w.friends} in ${c.w.home}.\nRound to the nearest ${show(to)}.`);
  },
  'g4-frac-equiv': (r, lv, c) => {
    const d = pick(r, [2, 3, 4, 5, 6, 8, 10, 12]);
    let n = int(r, 1, d - 1);
    const k = int(r, 2, 5);
    if (lv === 0) return { text: `${c.Name} eats ${n}/${d} of a ${c.w.pie}. Cut each slice into ${k}.\nHow many small slices is that?`, big: `${n}/${d} = ☐/${d * k}`, answer: { kind: 'num', value: n * k }, steps: [`Each slice became ${k}, so top and bottom both get × ${k}.`, `${n} × ${k} = ${n * k}`] };
    [n] = simplify(n, d);
    const [sn, sd] = simplify(n * k, d * k);
    return { text: `${c.Name} ate ${n * k} of ${d * k} slices of a ${c.w.pie}.\nWrite it in simplest form, like 3/4.`, big: `${n * k}/${d * k}`, answer: { kind: 'frac', n: sn, d: sd, simplest: true, keys: ['/'] }, steps: [`The biggest number that divides ${n * k} and ${d * k} is ${gcd(n * k, d * k)}.`, `${fracText(sn, sd)}`] };
  },
  'g4-frac-compare': (r, _lv, c) => {
    const d1 = pick(r, [2, 3, 4, 5, 6, 8, 10, 12]);
    const d2 = pick(r, [2, 3, 4, 5, 6, 8, 10, 12]);
    const a = int(r, 1, d1 - 1);
    const b = int(r, 1, d2 - 1);
    const sign = a * d2 > b * d1 ? '>' : a * d2 < b * d1 ? '<' : '=';
    return { text: `${c.Name} flew ${a}/${d1} of the way home. A friend flew ${b}/${d2} of the same trip.\nWhich sign goes in the box?`, big: `${a}/${d1}  ☐  ${b}/${d2}`, answer: choice(r, sign, ['<', '>', '=']), steps: [`Cross multiply: ${a} × ${d2} = ${a * d2}, ${b} × ${d1} = ${b * d1}.`, `${a}/${d1} ${sign} ${b}/${d2}`] };
  },
  'g4-frac-add': (r, lv, c) => {
    const d = pick(r, [3, 4, 5, 6, 8, 10, 12]);
    const a = int(r, 1, d - 1);
    const b = int(r, 1, lv ? d : d - a);
    const plus = r() < 0.6 || a < b;
    const n = plus ? a + b : a - b;
    const text = plus ? `${c.Name} eats ${a}/${d} of a ${c.w.pie}, then ${b}/${d} more.\nHow much in all? Type it like 5/8.` : `${a}/${d} of a ${c.w.pie} is left. ${c.Name} eats ${b}/${d}.\nHow much is left now? Type it like 5/8.`;
    return { text, big: `${a}/${d} ${plus ? '+' : '−'} ${b}/${d}`, visual: { kind: 'fracBar', parts: d, shaded: Math.min(d, a) }, answer: { kind: 'frac', n, d, keys: ['/'] }, steps: ['Same size slices: keep the bottom, work with the tops.', `${a} ${plus ? '+' : '−'} ${b} = ${n}`, `${n}/${d}`] };
  },
  'g4-mixed': (r, _lv, c) => {
    const d = pick(r, [2, 3, 4, 5, 6, 8]);
    const w = int(r, 1, 5);
    const n = int(r, 1, d - 1);
    return { text: `${c.Name} has ${w} whole ${c.w.pie}${w === 1 ? '' : 's'} and ${n}/${d} of another, all cut into ${d} equal slices.\nHow many slices is that, as a fraction like 7/3?`, big: `${w} ${n}/${d}`, answer: { kind: 'frac', n: w * d + n, d, keys: ['/'] }, steps: [`${w} whole ${w === 1 ? 'pie' : 'pies'} = ${w} × ${d} = ${w * d} slices.`, `${w * d} + ${n} = ${w * d + n}`, `${w * d + n}/${d}`] };
  },
  'g4-frac-whole': (r, _lv, c) => {
    const d = pick(r, [2, 3, 4, 5, 6, 8, 10]);
    const n = int(r, 1, d - 1);
    const k = int(r, 2, 9);
    return { text: `${c.Name} drinks ${n}/${d} of a bucket of ${c.w.water} each day for ${k} days.\nHow many buckets in all? A fraction like 8/3 is fine.`, big: `${k} × ${n}/${d}`, answer: { kind: 'frac', n: k * n, d, keys: ['/'] }, steps: [`${k} groups of ${n}/${d}: multiply the top.`, `${k} × ${n} = ${k * n}`, `${k * n}/${d}`] };
  },
  'g4-dec-frac': (r, lv, c) => {
    const hund = lv > 0 && r() < 0.6;
    const n = hund ? int(r, 1, 99) : int(r, 1, 9);
    const d = hund ? 100 : 10;
    const dec = show(n / d);
    if (r() < 0.5) return { text: `${c.Name} has flown ${n}/${d} of the way to ${c.w.home}.\nWrite it as a decimal.`, big: `${n}/${d}`, answer: { kind: 'num', value: n / d, keys: ['.'] }, steps: [`${n}/${d} means ${n} ${hund ? 'hundredth' : 'tenth'}${n === 1 ? '' : 's'}.`, dec] };
    return { text: `${c.Name}'s bucket is ${dec} full of ${c.w.water}.\nWrite it as a fraction with 10 or 100 on the bottom.`, big: dec, answer: { kind: 'frac', n, d, keys: ['/'] }, steps: [`${dec} is ${n} ${hund ? 'hundredth' : 'tenth'}${n === 1 ? '' : 's'}.`, `${n}/${d}`] };
  },
  'g4-dec-compare': (r, _lv, c) => {
    const a = int(r, 1, 99) / (r() < 0.5 ? 10 : 100);
    const b = int(r, 1, 99) / (r() < 0.5 ? 10 : 100);
    const sign = a > b ? '>' : a < b ? '<' : '=';
    return { text: `${c.Name}'s bucket holds ${show(a)} L of ${c.w.water}. A friend's holds ${show(b)} L.\nWhich sign goes in the box?`, big: `${show(a)}  ☐  ${show(b)}`, answer: choice(r, sign, ['<', '>', '=']), steps: [`Give both the same number of places: ${a.toFixed(2)} and ${b.toFixed(2)}.`, `${show(a)} ${sign} ${show(b)}`] };
  },
  'g4-angle-kind': (r, _lv, c) => {
    const deg = pick(r, [int(r, 15, 80), 90, int(r, 100, 170), 180]);
    const name = deg < 90 ? 'Acute' : deg === 90 ? 'Right' : deg < 180 ? 'Obtuse' : 'Straight';
    return { text: `${c.Name} opens a wing this far.\nWhat kind of angle is it?`, visual: { kind: 'angle', deg }, answer: choice(r, name, ['Acute', 'Right', 'Obtuse', 'Straight']), steps: ['Less than 90° is acute, exactly 90° is right, between 90° and 180° is obtuse, 180° is straight.', `${deg}°: ${name}`] };
  },
  'g4-angle-add': (r, _lv, c) => {
    const total = pick(r, [90, 180, 360]);
    const a = int(r, 10, total - 10);
    const what = total === 360 ? 'a full spin' : total === 180 ? 'a half turn' : 'a quarter turn';
    return num(total - a, [`${what[0].toUpperCase()}${what.slice(1)} is ${total}°.`, `${total} − ${a} = ${total - a}`], `${c.Name} does ${what} (${total}°) in two moves. The first move turns ${a}°.\nHow many degrees is the second?`);
  },
  'g4-area-missing': (r, _lv, c) => {
    const w = int(r, 3, 15);
    const h = int(r, 3, 15);
    return r() < 0.5
      ? num(w, [`Area = length × width, so divide.`, `${w * h} ÷ ${h} = ${w} m`], `${c.Name}'s new nest floor must be ${w * h} square m. One side is ${h} m.\nHow long is the other side?`, { visual: { kind: 'logRect', w, h, unit: 'm', hideW: true } })
      : num(w * h, [`Halfway around: ${2 * (w + h)} ÷ 2 = ${w + h}. Other side: ${w + h} − ${h} = ${w}.`, `Area: ${w} × ${h} = ${w * h}`], `${c.Name} has ${2 * (w + h)} m of ${c.w.logs} for a nest wall. One side is ${h} m.\nWhat is the floor area, in square m?`, { visual: { kind: 'logRect', w, h, unit: 'm', hideW: true } });
  },
  'g4-units': (r, _lv, c) => {
    const [big, small, k] = pick(r, [['m', 'cm', 100], ['km', 'm', 1000], ['kg', 'g', 1000], ['L', 'mL', 1000], ['hours', 'minutes', 60], ['minutes', 'seconds', 60], ['feet', 'inches', 12], ['yards', 'feet', 3]] as const);
    const n = int(r, 2, 12);
    return num(n * k, [`1 ${big === 'feet' ? 'foot' : big.replace(/s$/, '')} = ${k} ${small}.`, `${n} × ${k} = ${n * k}`], `${c.Name} measures ${n} ${big} for the trip to ${c.w.home}.\nHow many ${small} is that?`);
  },
  'g4-pattern': (r, lv, c) => {
    const start = int(r, 1, 20);
    if (lv === 2) {
      const k = pick(r, [2, 3]);
      const seq = [0, 1, 2, 3].map((i) => start * k ** i);
      return { text: `${c.Name} counts the ${c.w.friends} in ${c.w.home} each year.\nWhat comes next?`, big: `${seq.join(', ')}, ?`, answer: { kind: 'num', value: start * k ** 4 }, steps: [`Each number is ${k} times the last.`, `${seq[3]} × ${k} = ${start * k ** 4}`] };
    }
    const step = int(r, 2, 12);
    const seq = [0, 1, 2, 3].map((i) => start + i * step);
    return { text: `${c.Name} adds the same number of ${c.w.gems} to the hoard each day.\nWhat comes next?`, big: `${seq.join(', ')}, ?`, answer: { kind: 'num', value: start + 4 * step }, steps: [`Each day adds ${step}.`, `${seq[3]} + ${step} = ${start + 4 * step}`] };
  },
};
