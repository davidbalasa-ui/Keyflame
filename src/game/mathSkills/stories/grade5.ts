// Grade 5 dragon stories.

import { fracText, int, lcm, pick, show, simplify, tidy } from '../num';
import type { Problem } from '../types';
import type { Story } from './world';

const num = (value: number, steps: string[], text: string, extra: Partial<Problem> = {}): Problem => ({ text, answer: { kind: 'num', value: tidy(value) }, steps, ...extra });
const dec = (value: number, steps: string[], text: string, big?: string): Problem => ({ text, big, answer: { kind: 'num', value: tidy(value), keys: ['.'] }, steps });
const D = [2, 3, 4, 5, 6, 8, 10, 12];

export const STORIES5: Record<string, Story> = {
  'g5-mult': (r, lv, c) => {
    const a = int(r, 100, lv === 2 ? 9999 : 999);
    const b = int(r, 11, lv ? 99 : 30);
    const t = Math.floor(b / 10) * 10;
    return num(a * b, [`${show(a)} × ${t} = ${show(a * t)}.`, `${show(a)} × ${b % 10} = ${show(a * (b % 10))}.`, `Add: ${show(a * b)}`], `Each of ${c.name}'s ${b} treasure chests holds ${show(a)} ${c.w.gems}.\nHow many ${c.w.gems} in all?`);
  },
  'g5-div2': (r, lv, c) => {
    const b = int(r, 11, lv ? 99 : 30);
    const q = int(r, 11, lv === 2 ? 999 : 99);
    return num(q, [`Estimate how many ${b}s fit, place by place.`, `Check: ${q} × ${b} = ${show(q * b)}`, `${q} km`], `${c.Name} flies ${show(b * q)} km in ${b} days, the same each day.\nHow many km each day?`);
  },
  'g5-order': (r, lv, c) => {
    const [a, b, k] = [int(r, 2, 12), int(r, 2, 12), int(r, 2, 9)];
    const forms: Array<[string, number, string, string]> = [
      [`(${a} + ${b}) × ${k}`, (a + b) * k, `Brackets first: ${a + b}, then × ${k}.`, `${c.Name} has ${a} red and ${b} blue ${c.w.gems} in each of ${k} pouches.`],
      [`${a} + ${b} × ${k}`, a + b * k, `Multiply first: ${b * k}, then add ${a}.`, `${c.Name} has ${a} loose ${c.w.gems} and ${k} pouches of ${b}.`],
      [`${a * k} ÷ ${k} + ${b}`, a + b, `Divide first: ${a}, then add ${b}.`, `${c.Name} shares ${a * k} ${c.w.gems} into ${k} piles, then adds ${b} to one pile.`],
      [`${k} × (${a + b} − ${b})`, k * a, `Brackets first: ${a}, then × ${k}.`, `${c.Name} had ${a + b} ${c.w.embers} in each of ${k} nests and took ${b} from each.`],
    ];
    const [big, v, s, story] = pick(r, lv ? forms : forms.slice(0, 2));
    return { text: `${story}\nThis matches the math below. Work it out.`, big, answer: { kind: 'num', value: v }, steps: ['Brackets, then × and ÷, then + and −.', s, `${v}`] };
  },
  'g5-pow10': (r, _lv, c) => {
    const n = int(r, 1, 999) / pick(r, [1, 10, 100]);
    const p = pick(r, [10, 100, 1000]);
    const up = r() < 0.5;
    const v = up ? n * p : n / p;
    const z = String(p).length - 1;
    const text = up ? `One ${c.w.gems.replace(/s$/, '')} weighs ${show(n)} g. ${c.Name} carries ${show(p)} of them.\nHow many grams?` : `${c.Name} shares ${show(n)} kg of ${c.w.embers} into ${show(p)} equal bags.\nHow many kg in each bag?`;
    return dec(v, [`${up ? 'Times' : 'Divided by'} ${show(p)}: move the point ${z} place${z > 1 ? 's' : ''} ${up ? 'right' : 'left'}.`, show(v)], text, `${show(n)} ${up ? '×' : '÷'} ${show(p)}`);
  },
  'g5-dec-add': (r, lv, c) => {
    const a = int(r, 10, lv ? 9999 : 999) / 100;
    const b = int(r, 1, lv ? 999 : 99) / pick(r, [10, 100]);
    const plus = r() < 0.5 || b > a;
    const v = plus ? a + b : a - b;
    const text = plus ? `${c.Name} flies ${show(a)} km, rests, then flies ${show(b)} km more.\nHow far in all, in km?` : `The trip to ${c.w.home} is ${show(a)} km. ${c.Name} has flown ${show(b)} km.\nHow far is left, in km?`;
    return dec(v, ['Line up the decimal points. Fill gaps with zeros.', `${show(a)} ${plus ? '+' : '−'} ${show(b)} = ${show(v)}`], text, `${show(a)} ${plus ? '+' : '−'} ${show(b)}`);
  },
  'g5-dec-mult': (r, lv, c) => {
    const a = int(r, 2, lv ? 99 : 20) / 10;
    let b = lv === 2 ? int(r, 2, 99) / 10 : int(r, 2, 9) / (r() < 0.5 ? 1 : 10);
    if (b === 1) b = 1.5;
    const pa = String(a).split('.')[1]?.length ?? 0;
    const pb = String(b).split('.')[1]?.length ?? 0;
    return dec(a * b, [`Multiply without the points: ${Math.round(a * 10 ** pa)} × ${Math.round(b * 10 ** pb)}.`, `Put back ${pa + pb} decimal place${pa + pb === 1 ? '' : 's'}.`, show(tidy(a * b))], `Each bucket holds ${show(a)} L of ${c.w.water}. ${c.Name} pours out ${show(b)} buckets' worth.\nHow many liters is that?`, `${show(a)} × ${show(b)}`);
  },
  'g5-dec-div': (r, lv, c) => {
    const b = lv === 2 ? pick(r, [0.2, 0.4, 0.5, 0.3, 0.6]) : int(r, 2, 9);
    const q = int(r, 2, 99) / 10;
    const a = tidy(q * b);
    const text = lv === 2 ? `${c.Name} pours ${show(a)} L of ${c.w.water} into cups of ${show(b)} L.\nHow many cups?` : `${c.Name} shares ${show(a)} kg of ${c.w.embers} equally into ${b} bags.\nHow many kg in each bag?`;
    return dec(q, lv === 2 ? [`Make the divisor whole: times both by 10.`, `${show(a * 10)} ÷ ${show(b * 10)} = ${show(q)}`] : [`Divide as usual; keep the point above the point.`, `${show(a)} ÷ ${b} = ${show(q)}`], text, `${show(a)} ÷ ${show(b)}`);
  },
  'g5-dec-round': (r, _lv, c) => {
    const n = int(r, 1000, 99999) / 1000;
    const [to, places] = pick(r, [['whole number', 0], ['tenth', 1], ['hundredth', 2]] as const);
    const v = Math.round(n * 10 ** places) / 10 ** places;
    return dec(v, [`Look one place past the ${to}: 5 or more rounds up.`, show(v)], `${c.Name}'s wingspan is ${show(n)} m.\nRound it to the nearest ${to}.`);
  },
  'g5-frac-add': (r, lv, c) => {
    const d1 = pick(r, D);
    let d2 = pick(r, D);
    if (d2 === d1) d2 = d1 === 12 ? 4 : d1 + (d1 % 2 ? 1 : 2) > 12 ? 3 : d1 + (d1 % 2 ? 1 : 2);
    const a = int(r, 1, lv ? 2 * d1 : d1 - 1);
    const b = int(r, 1, d2 - 1);
    const L = lcm(d1, d2);
    const plus = r() < 0.6 || a / d1 < b / d2;
    const n = plus ? a * (L / d1) + b * (L / d2) : a * (L / d1) - b * (L / d2);
    const [sn, sd] = simplify(n, L);
    const text = plus ? `${c.Name} flies ${a}/${d1} of an hour, then ${b}/${d2} of an hour more.\nHow long in all? Simplest form, like 11/12.` : `${c.Name} had ${a}/${d1} of a ${c.w.pie} and ate ${b}/${d2} of a pie.\nHow much is left? Simplest form, like 1/12.`;
    return { text, big: `${a}/${d1} ${plus ? '+' : '−'} ${b}/${d2}`, answer: { kind: 'frac', n: sn, d: sd, simplest: true, keys: ['/'] }, steps: [`Cut both into the same size pieces: ${L}ths.`, `${a * (L / d1)}/${L} ${plus ? '+' : '−'} ${b * (L / d2)}/${L} = ${n}/${L}`, fracText(sn, sd)] };
  },
  'g5-frac-mult': (r, _lv, c) => {
    const [d1, d2] = [pick(r, D), pick(r, D)];
    const [a, b] = [int(r, 1, d1), int(r, 1, d2)];
    const [sn, sd] = simplify(a * b, d1 * d2);
    return { text: `${b}/${d2} of a ${c.w.pie} is left. ${c.Name} eats ${a}/${d1} of what is left.\nWhat part of the whole pie is that? Simplest form, like 2/5.`, big: `${a}/${d1} × ${b}/${d2}`, answer: { kind: 'frac', n: sn, d: sd, simplest: true, keys: ['/'] }, steps: [`"${a}/${d1} of" means times.`, `Tops: ${a} × ${b} = ${a * b}. Bottoms: ${d1} × ${d2} = ${d1 * d2}.`, `${a * b}/${d1 * d2} = ${fracText(sn, sd)}`] };
  },
  'g5-frac-div': (r, _lv, c) => {
    const d = int(r, 2, 9);
    const w = int(r, 2, 9);
    if (r() < 0.5) return { text: `${c.Name} cuts ${w} ${c.w.pie}s into slices of 1/${d} each.\nHow many slices?`, big: `${w} ÷ 1/${d}`, visual: { kind: 'fracBar', parts: d, shaded: d }, answer: { kind: 'num', value: w * d }, steps: [`Each pie gives ${d} slices.`, `${w} × ${d} = ${w * d}`] };
    return { text: `${c.Name} shares 1/${d} of a ${c.w.pie} equally among ${w} baby dragons.\nWhat part of the pie does each get? Type it like 1/12.`, big: `1/${d} ÷ ${w}`, answer: { kind: 'frac', n: 1, d: d * w, keys: ['/'] }, steps: [`Split 1/${d} into ${w} equal parts.`, `1/${d} ÷ ${w} = 1/${d * w}`] };
  },
  'g5-volume': (r, _lv, c) => {
    const [l, w, h] = [int(r, 2, 12), int(r, 2, 10), int(r, 2, 10)];
    return num(l * w * h, ['Volume = length × width × height.', `${l} × ${w} × ${h} = ${l * w * h}`], `${c.Name}'s treasure chest is ${l} by ${w} by ${h} cubes.\nHow many cube ${c.w.gems} fit inside?`, { visual: { kind: 'prism', l, w, h } });
  },
  'g5-coord': (r, _lv, c) => {
    const x = int(r, 0, 10);
    const y = int(r, 0, 10);
    return { text: `The map shows where ${c.name} hid a treasure. Type x, then y, split by a comma (3,5).`, visual: { kind: 'grid', points: [{ x, y, label: 'gem' }], size: 10 }, answer: { kind: 'pair', a: x, b: y }, steps: [`Go across first: ${x}. Then up: ${y}.`, `(${x}, ${y})`] };
  },
  'g5-units': (r, _lv, c) => {
    const [big, small, k] = pick(r, [['m', 'cm', 100], ['km', 'm', 1000], ['kg', 'g', 1000], ['L', 'mL', 1000]] as const);
    const n = int(r, 11, 99) / 10;
    if (r() < 0.5) return num(n * k, [`1 ${big} = ${k} ${small}.`, `${show(n)} × ${k} = ${show(n * k)}`], `${c.Name} measures ${show(n)} ${big} on the way to ${c.w.home}.\nHow many ${small} is that?`);
    return dec(n, [`${k} ${small} = 1 ${big}.`, `${show(tidy(n * k))} ÷ ${k} = ${show(n)}`], `${c.Name} measures ${show(tidy(n * k))} ${small}.\nHow many ${big} is that?`);
  },
};
