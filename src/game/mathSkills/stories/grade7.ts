// Grade 7 and 8 dragon stories. Where the numbers live inside the generator, the story frames
// the same problem; the rest are told fresh.

import { fracText, int, pick, show, simplify, tidy } from '../num';
import { GRADE7 } from '../grade7';
import { GRADE8 } from '../grade8';
import { framed } from './frame';
import type { Problem } from '../types';
import type { Story } from './world';

const g7 = (id: string) => () => GRADE7.find((s) => s.id === id)!;
const g8 = (id: string) => () => GRADE8.find((s) => s.id === id)!;

/** A number line from below the landing spot to above the start, ticks every 1, 5 or 10. */
function diveLine(from: number, to: number): Problem['visual'] {
  const span = from - to;
  const step = span <= 10 ? 1 : span <= 40 ? 5 : 10;
  return { kind: 'numberLine', min: step * Math.floor((to - 1) / step), max: step * Math.ceil((from + 1) / step), step, labels: true, mark: from };
}

export const STORIES7: Record<string, Story> = {
  'g7-int-add': (r, lv, c) => {
    const a = int(r, 2, lv ? 30 : 12);
    const b = int(r, a + 1, a + (lv ? 30 : 12));
    return { text: `${c.Name} flies ${a} m above the lake, then dives down ${b} m.\nWhere is ${c.name} now? (Below the water is negative.)`, big: `${a} − ${b}`, visual: diveLine(a, a - b), answer: { kind: 'num', value: a - b, keys: ['-'] }, steps: [`Start at ${a}. Diving ${b} m is ${a} − ${b}.`, `${a} m gets back to the water (0). ${b - a} m more goes below.`, `${show(a - b)} m`] };
  },
  'g7-int-mult': framed(g7('g7-int-mult'), (c) => `${c.Name} climbs (positive) and dives (negative) the same number of meters each minute.`),
  'g7-rational': framed(g7('g7-rational'), (c) => `${c.Name}'s height changes as ${c.name} rises and dives (below the lake is negative).`),
  'g7-proportion': framed(g7('g7-proportion'), (c) => `${c.Name} mixes ${c.w.gems} and ${c.w.embers} in the same ratio for every nest.`),
  'g7-const': framed(g7('g7-const'), (c) => `${c.Name} flies at a steady speed: x is hours, y is km flown.`),
  'g7-pct-change': (r, _lv, c) => {
    const base = pick(r, [20, 40, 50, 60, 80, 120, 150, 200, 400]);
    // Only whole gems and logs: 25% of 50 would leave 37.5.
    const p = pick(r, [10, 20, 25, 50, 75].filter((x) => (base * x) % 100 === 0));
    const up = r() < 0.5;
    const v = up ? base * (1 + p / 100) : base * (1 - p / 100);
    return { text: up ? `${c.Name}'s hoard of ${base} ${c.w.gems} grows by ${p}%.\nHow many now?` : `${c.Name} has ${base} ${c.w.logs} and burns ${p}% for winter warmth.\nHow many are left?`, answer: { kind: 'num', value: tidy(v), keys: ['.'] }, steps: [`${p}% of ${base} = ${show(tidy((base * p) / 100))}.`, `${base} ${up ? '+' : '−'} ${show(tidy((base * p) / 100))} = ${show(tidy(v))}`] };
  },
  'g7-like-terms': framed(g7('g7-like-terms'), (c) => `${c.Name} counts pouches (x) and loose ${c.w.gems}: put like with like.`),
  'g7-twostep': framed(g7('g7-twostep'), (c) => `${c.Name} has some pouches of x ${c.w.gems}, plus or minus a few loose ones.`),
  'g7-ineq': framed(g7('g7-ineq'), (c) => `${c.Name} needs enough ${c.w.gems} for a trip: find every x that works.`),
  'g7-circle': (r, _lv, c) => {
    const rad = int(r, 1, 12);
    const showD = r() < 0.4;
    const area = r() < 0.5;
    const v = area ? 3.14 * rad * rad : 2 * 3.14 * rad;
    return { text: `${c.Name} builds a round nest. Use 3.14 for π.\nWhat is the ${area ? 'floor area' : 'distance around (circumference)'}?`, visual: { kind: 'circle', r: rad, show: showD ? 'd' : 'r' }, answer: { kind: 'num', value: tidy(v), keys: ['.'] }, steps: [showD ? `Radius is half the diameter: ${rad}.` : `Radius: ${rad}.`, area ? `Area = π × r × r = 3.14 × ${rad} × ${rad}` : `Circumference = 2 × π × r = 2 × 3.14 × ${rad}`, show(tidy(v))] };
  },
  'g7-angles': framed(g7('g7-angles'), (c) => `${c.Name} lays two ${c.w.logs} across each other for the nest frame.`),
  'g7-prob': (r, _lv, c) => {
    const colors = ['red', 'blue', 'gold', 'green'];
    const counts = colors.map(() => int(r, 1, 6));
    const i = int(r, 0, 3);
    const total = counts.reduce((s, x) => s + x, 0);
    const [n, d] = simplify(counts[i], total);
    return { text: `${c.Name}'s bag has ${colors.map((col, k) => `${counts[k]} ${col}`).join(', ')} ${c.w.gems}. ${c.Name} picks one without looking.\nWhat is the chance it is ${colors[i]}? Simplest form, like 1/4.`, answer: { kind: 'frac', n, d, simplest: true, keys: ['/'] }, steps: [`Chance = ${colors[i]} ÷ all = ${counts[i]}/${total}.`, fracText(n, d)] };
  },
  'g7-scale': (r, _lv, c) => {
    const s = pick(r, [2, 5, 10, 20, 25, 50]);
    const cm = int(r, 2, 15);
    return { text: `On ${c.name}'s map of ${c.w.home}, 1 cm stands for ${s} km. The nest and the lake are ${cm} cm apart on the map.\nHow far is the real flight, in km?`, answer: { kind: 'num', value: s * cm }, steps: [`Each cm is ${s} km.`, `${cm} × ${s} = ${s * cm} km`] };
  },
};

export const STORIES8: Record<string, Story> = {
  'g8-exp-rules': framed(g8('g8-exp-rules'), (c) => `${c.Name}'s ${c.w.friends} grow in powers: keep the base, work with the exponents.`),
  'g8-neg-exp': framed(g8('g8-neg-exp'), (c) => `${c.Name} shrinks a map by the same factor again and again.`),
  'g8-sci': framed(g8('g8-sci'), (c) => `${c.Name} writes very big and very small distances in the star chart.`),
  'g8-roots': framed(g8('g8-roots'), (c) => `${c.Name}'s nest floor (or treasure cube) has this many tiles. How long is one side?`),
  'g8-rational': framed(g8('g8-rational'), (c) => `${c.Name} measures a wing with a perfect ruler. Can the length be written as a fraction?`),
  'g8-pythag': framed(g8('g8-pythag'), (c) => `${c.Name} flies straight across instead of along two sides of a field.`),
  'g8-slope': framed(g8('g8-slope'), (c) => `${c.Name} climbs a mountain path between two points on the map.`),
  'g8-multistep': framed(g8('g8-multistep'), (c) => `${c.Name} and a friend end up with the same number of ${c.w.gems}.`),
  'g8-system': framed(g8('g8-system'), (c) => `${c.Name} buys x red and y blue ${c.w.gems} at the market.`),
  'g8-func': framed(g8('g8-func'), (c) => `f(x) is how high ${c.name} is after x seconds.`),
  'g8-linear': framed(g8('g8-linear'), (c) => `y is ${c.name}'s height and x is the minutes of a steady climb.`),
  'g8-volume': framed(g8('g8-volume'), (c) => `${c.Name} fills a container with ${c.w.water}.`),
  'g8-transform': framed(g8('g8-transform'), (c) => `${c.Name} moves a treasure on the map grid.`),
};
