// Algebra 1 and Geometry dragon stories: the same problems, set in the dragon's world.

import { ALGEBRA1 } from '../algebra';
import { GEOMETRY } from '../geometry';
import { int } from '../num';
import { framed } from './frame';
import type { Story } from './world';

const a1 = (id: string) => () => ALGEBRA1.find((s) => s.id === id)!;
const geo = (id: string) => () => GEOMETRY.find((s) => s.id === id)!;

export const STORIES_UPPER: Record<string, Story> = {
  'a1-solve': framed(a1('a1-solve'), (c) => `${c.Name} balances two piles of ${c.w.gems}: both sides are equal.`),
  'a1-literal': framed(a1('a1-literal'), (c) => `${c.Name} keeps a book of building formulas for nests.`),
  'a1-ineq': framed(a1('a1-ineq'), (c) => `${c.Name} plans how many ${c.w.embers} a winter needs.`),
  'a1-line-2pts': framed(a1('a1-line-2pts'), (c) => `${c.Name} flies in a straight line through two points on the map.`),
  'a1-graph': framed(a1('a1-graph'), (c) => `${c.Name} left these dots on the map, all on one straight flight path.`),
  'a1-system': framed(a1('a1-system'), (c) => `${c.Name} trades x ${c.w.gems} and y ${c.w.embers} at two different markets.`),
  'a1-poly-add': framed(a1('a1-poly-add'), (c) => `${c.Name} adds up two treasure maps of x² and x areas.`),
  'a1-foil': framed(a1('a1-foil'), (c) => `${c.Name} makes a square nest x m wide bigger and smaller on each side.`),
  'a1-factor': framed(a1('a1-factor'), (c) => `${c.Name}'s rectangle nest has this area. Find its two sides.`),
  'a1-quad-solve': framed(a1('a1-quad-solve'), (c) => `${c.Name} finds where a flight path meets the ground.`),
  'a1-sqrt-solve': framed(a1('a1-sqrt-solve'), (c) => `${c.Name}'s square nest floor has this area.`),
  'a1-arith-seq': framed(a1('a1-arith-seq'), (c) => `${c.Name} flies in steady steps: the height changes by the same amount each time.`),
  'a1-exp-growth': (r, _lv, c) => {
    const start = int(r, 2, 10);
    const k = r() < 0.6 ? 2 : 3;
    const t = int(r, 2, k === 2 ? 6 : 4);
    return { text: `${c.Name} finds a patch of glowing moss in ${c.w.home}. It starts at ${start} spots and ${k === 2 ? 'doubles' : 'triples'} every day.\nHow many spots after ${t} days?`, answer: { kind: 'num', value: start * k ** t }, steps: [`${start} × ${k} × … (${t} times) = ${start} × ${k}^${t}`, `${start} × ${k ** t} = ${start * k ** t}`] };
  },
  'a1-abs-eq': framed(a1('a1-abs-eq'), (c) => `${c.Name} is a set distance from a landmark, on either side.`),
  'a1-domain': framed(a1('a1-domain'), (c) => `${c.Name} matched each egg (x) to the nest it hatched in (y).`),
  'geo-parallel': framed(geo('geo-parallel'), (c) => `${c.Name} lays two parallel ${c.w.logs} and one across them.`),
  'geo-tri-sum': framed(geo('geo-tri-sum'), (c) => `${c.Name} builds a triangle nest from three ${c.w.logs}.`),
  'geo-polygon': framed(geo('geo-polygon'), (c) => `${c.Name} builds a nest with straight ${c.w.logs} for sides.`),
  'geo-similar': framed(geo('geo-similar'), (c) => `${c.Name} builds a big nest the same shape as a small one.`),
  'geo-surface': framed(geo('geo-surface'), (c) => `${c.Name} wraps a treasure chest in leaves.`),
  'geo-distance': framed(geo('geo-distance'), (c) => `${c.Name} flies straight between two spots on the map.`),
  'geo-midpoint': framed(geo('geo-midpoint'), (c) => `${c.Name} meets a friend exactly halfway.`),
  'geo-special-tri': framed(geo('geo-special-tri'), (c) => `${c.Name} props a ${c.w.logs.replace(/s$/, '')} against the nest wall.`),
  'geo-arc': framed(geo('geo-arc'), (c) => `${c.Name} flies part of the way around a round lake.`),
  'geo-volume': framed(geo('geo-volume'), (c) => `${c.Name} builds a storehouse for ${c.w.embers}.`),
};
