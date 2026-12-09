// Grade 6 dragon stories.

import { choice, fracText, gcd, int, lcm, pick, show, simplify, tidy } from '../num';
import { GRADE6 } from '../grade6';
import type { Problem } from '../types';
import { framed } from './frame';
import type { Story } from './world';

const num = (value: number, steps: string[], text: string, extra: Partial<Problem> = {}): Problem => ({ text, answer: { kind: 'num', value: tidy(value) }, steps, ...extra });
const signed = (value: number, steps: string[], text: string, extra: Partial<Problem> = {}): Problem => ({ text, answer: { kind: 'num', value, keys: ['-'] }, steps, ...extra });
const skill = (id: string) => () => GRADE6.find((s) => s.id === id)!;

export const STORIES6: Record<string, Story> = {
  'g6-ratio': (r, _lv, c) => {
    const [a, b] = [int(r, 2, 9), int(r, 2, 10)];
    const k = int(r, 2, 8);
    return { text: `${c.Name}'s nest glows best with ${a} ${c.w.gems} for every ${b} ${c.w.embers}. ${c.Name} has ${a * k} ${c.w.gems}.\nHow many ${c.w.embers} are needed?`, big: `${a} : ${b} = ${a * k} : ☐`, answer: { kind: 'num', value: b * k }, steps: [`${a} was multiplied by ${k} to make ${a * k}.`, `Do the same: ${b} × ${k} = ${b * k}`] };
  },
  'g6-rate': (r, lv, c) => {
    const per = int(r, 3, lv ? 80 : 20);
    const t = int(r, 2, 9);
    return num(per, [`Same speed every hour: divide to find 1 hour.`, `${per * t} km ÷ ${t} hours = ${per} km each hour`], `${c.Name} flies ${per * t} km to ${c.w.home} in ${t} hours at a steady speed.\nHow many km each hour?`);
  },
  'g6-percent': (r, lv, c) => {
    const p = pick(r, lv ? [5, 15, 20, 30, 40, 60, 75, 80, 12.5] : [10, 25, 50, 75]);
    // 12.5% of 20 or 60 would be half a gem: only bases that give whole gems.
    const base = pick(r, p === 12.5 ? [40, 80, 120, 200, 240, 400] : [20, 40, 60, 80, 120, 200, 240, 400]);
    const v = (p / 100) * base;
    if (lv === 2 && Number.isInteger(v) && v > 0) return num(base, [`${p}% of the whole is ${v}.`, `${p}% = ${p / 100}.`, `Whole = ${v} ÷ ${p / 100} = ${base}`], `${show(v)} of ${c.name}'s ${c.w.gems} ${v === 1 ? 'is' : 'are'} blue. That is ${p}% of the hoard.\nHow many ${c.w.gems} in the whole hoard?`);
    return { text: `${p}% of ${c.name}'s ${base} ${c.w.gems} are blue.\nHow many are blue?`, big: `${p}% of ${base}`, answer: { kind: 'num', value: tidy(v), keys: ['.'] }, steps: [`${p}% means ${p} out of every 100.`, `${base} × ${p} ÷ 100 = ${show(tidy(v))}`], ...(p % 10 === 0 ? { visual: { kind: 'fracBar' as const, parts: 10, shaded: p / 10 } } : {}) };
  },
  'g6-frac-div': (r, _lv, c) => {
    const [d1, d2] = [pick(r, [2, 3, 4, 5, 6, 8]), pick(r, [2, 3, 4, 5, 6, 8])];
    const [a, b] = [int(r, 1, d1 + 2), int(r, 1, d2 - 1)];
    const [sn, sd] = simplify(a * d2, d1 * b);
    return { text: `${c.Name} has ${a}/${d1} of a bucket of ${c.w.water}. Each baby dragon drinks ${b}/${d2} of a bucket.\nHow many drinks is that? Simplest form, like 15/8.`, big: `${a}/${d1} ÷ ${b}/${d2}`, answer: { kind: 'frac', n: sn, d: sd, simplest: true, keys: ['/'] }, steps: [`How many ${b}/${d2}s fit in ${a}/${d1}? Flip and multiply: ${a}/${d1} × ${d2}/${b}.`, `${a * d2}/${d1 * b} = ${fracText(sn, sd)}`] };
  },
  'g6-gcf': (r, _lv, c) => {
    const g = int(r, 2, 12);
    let [a, b] = [g * int(r, 1, 6), g * int(r, 1, 6)];
    if (a === b) b += g;
    return r() < 0.5
      ? num(gcd(a, b), [`Each bag needs the same number of each, so the bag count divides both ${a} and ${b}.`, `The biggest number that divides both is ${gcd(a, b)}.`], `${c.Name} packs ${a} ${c.w.gems} and ${b} ${c.w.embers} into gift bags, all the same, none left over.\nWhat is the most bags?`)
      : num(lcm(a, b), [`List the days for each: multiples of ${a} and of ${b}.`, `The first day in both lists: ${lcm(a, b)}.`], `${c.Name} visits the ${c.w.friends} every ${a} days and the lake every ${b} days. Both were today.\nIn how many days are both on the same day again?`);
  },
  'g6-int-compare': (r, _lv, c) => {
    let [a, b] = [int(r, -20, 20), int(r, -20, 20)];
    if (a >= 0 && b >= 0) (a + b) % 2 ? (a = -a - 1) : (b = -b - 1);
    const sign = a > b ? '>' : a < b ? '<' : '=';
    return { text: `${c.Name} checks the weather in ${c.w.home}: ${show(a)}°C at night and ${show(b)}°C at dawn.\nWhich sign goes in the box?`, big: `${show(a)}  ☐  ${show(b)}`, answer: choice(r, sign, ['<', '>', '=']), steps: ['On a number line (or a thermometer), higher up is bigger.', `${show(a)} ${sign} ${show(b)}`] };
  },
  'g6-abs': (r, _lv, c) => {
    let n = int(r, -50, 50);
    if (n > 0 && r() < 0.5) n = -n;
    return num(Math.abs(n), [n === 0 ? 'At the surface the distance is 0.' : 'Distance from the water is never negative, above or below.', `|${show(n)}| = ${Math.abs(n)}`], `${c.Name} is at ${show(n)} m (below the lake is negative).\nHow many meters from the water's surface?`, { big: `|${show(n)}|` });
  },
  'g6-numline': (r, _lv, c) => {
    const mark = int(r, -10, 10);
    return signed(mark, ['Count jumps from 0 (the water). Below the water is negative.', show(mark)], `The dot shows how high ${c.name} is, in meters. 0 is the lake's surface.\nWhat number is at the dot?`, { visual: { kind: 'numberLine', min: -10, max: 10, step: 1, mark, labels: true } });
  },
  'g6-exp': (r, _lv, c) => {
    const b = int(r, 2, 10);
    const e = b <= 3 ? int(r, 2, 5) : int(r, 2, 3);
    const sup = '⁰¹²³⁴⁵⁶⁷⁸⁹';
    const text =
      e === 2
        ? `${c.Name}'s nest floor is a square, ${b} tiles on each side.\nHow many tiles?`
        : e === 3
          ? `${c.Name}'s treasure cube is ${b} ${c.w.gems} long, wide and tall.\nHow many ${c.w.gems}?`
          : `${c.Name} shares news in ${c.w.home}: each of the ${c.w.friends} tells ${b} more. Round 1 reaches ${b}, round 2 reaches ${b * b}.\nHow many hear it in round ${e}?`;
    return num(b ** e, [`${b} multiplied by itself ${e} times.`, `${Array(e).fill(b).join(' × ')} = ${b ** e}`], text, { big: `${b}${sup[e]}` });
  },
  'g6-eval': framed(skill('g6-eval'), (c, p) => (p.big?.includes('y') ? `${c.Name} earns x ${c.w.gems} per flight and spends y.` : `${c.Name} earns ${c.w.gems} on each of x flights, plus a bonus.`)),
  'g6-equiv-expr': framed(skill('g6-equiv-expr'), (c, p) => {
    const extra = p.big?.split('+ ')[1]?.replace(')', '');
    return `${c.Name} fills ${p.big?.split('(')[0]} pouches. Each holds x ${c.w.gems} and ${extra} ${extra === '1' ? c.w.embers.replace(/s$/, '') : c.w.embers}.`;
  }),
  'g6-onestep': (r, lv, c) => {
    const x = int(r, 1, lv ? 50 : 20);
    const a = int(r, 2, 12);
    const i = int(r, 0, 3);
    const forms: Array<[string, string, string, number]> = [
      [`x + ${a} = ${x + a}`, `Take ${a} from both sides: x = ${x + a} − ${a}.`, `${c.Name} had x ${c.w.gems}, then found ${a} more. Now there are ${x + a}.\nHow many at first?`, x],
      [`x − ${a} = ${x}`, `Add ${a} to both sides: x = ${x} + ${a}.`, `${c.Name} had x ${c.w.embers} and gave away ${a}. ${x} ${x === 1 ? 'is' : 'are'} left.\nHow many at first?`, x + a],
      [`${a}x = ${a * x}`, `Divide both sides by ${a}: x = ${a * x} ÷ ${a}.`, `${c.Name} has ${a} pouches with x ${c.w.gems} in each, ${a * x} in all.\nHow many in each pouch?`, x],
      [`x ÷ ${a} = ${x}`, `Multiply both sides by ${a}: x = ${x} × ${a}.`, `${c.Name} shared x ${c.w.embers} into ${a} nests. Each got ${x}.\nHow many were shared?`, x * a],
    ];
    const [big, step, text, value] = forms[i];
    return num(value, [step, `x = ${value}`], text, { big });
  },
  'g6-area-tri': (r, _lv, c) => {
    const [b, h] = [2 * int(r, 2, 10), int(r, 2, 12)];
    return r() < 0.5
      ? num((b * h) / 2, ['A triangle is half of a rectangle: base × height ÷ 2.', `${b} × ${h} ÷ 2 = ${(b * h) / 2} square m`], `${c.Name}'s nest has a triangle roof of ${c.w.logs}: base ${b} m, height ${h} m.\nWhat is its area, in square m?`, { visual: { kind: 'triangle', a: `${b} m`, b: `h = ${h} m`, c: '' } })
      : num(b * h, ['Slide the slanted end over: it is a rectangle. Base × height.', `${b} × ${h} = ${b * h} square m`], `${c.Name} lays a slanted landing pad: base ${b} m, height ${h} m (a parallelogram).\nWhat is its area, in square m?`);
  },
  'g6-stats': framed(skill('g6-stats'), (c) => `${c.Name} timed their last flights, in minutes.`),
};

