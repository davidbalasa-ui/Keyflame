// Geometry skills: angle relationships, triangles and polygons, similar figures, surface area,
// distance and midpoint, circles and special right triangles.

import { choice, int, pick, show, tidy } from './num';
import type { MathSkill } from './types';

const TRIPLES: Array<[number, number, number]> = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [6, 8, 10], [9, 12, 15]];

export const GEOMETRY: MathSkill[] = [
  {
    id: 'geo-parallel', grade: 'geo', strand: 'Geometry', title: 'Parallel lines and a transversal', sample: 'alternate angles',
    gen: (r) => {
      const deg = int(r, 35, 145);
      const ask = pick(r, ['corresponding', 'alternate', 'same-side', 'vertical'] as const);
      const v = ask === 'same-side' ? 180 - deg : deg;
      const name = ask === 'same-side' || ask === 'alternate' ? `${ask} interior` : ask;
      const why = `${name[0].toUpperCase() + name.slice(1)} angles ${ask === 'same-side' ? 'add to 180°' : 'are equal'}.`;
      return { text: `Two parallel lines are crossed by a third line. One angle is ${deg}°. What is the marked ${name} angle, in degrees?`, visual: { kind: 'parallel', deg, ask }, answer: { kind: 'num', value: v }, steps: [why, `${v}`] };
    },
  },
  {
    id: 'geo-tri-sum', grade: 'geo', strand: 'Geometry', title: 'Triangle angles', sample: '180° in all',
    gen: (r) => {
      const a = int(r, 20, 100);
      const b = int(r, 20, 160 - a);
      if (r() < 0.5) return { text: `A triangle has angles of ${a}° and ${b}°. What is the third angle, in degrees?`, answer: { kind: 'num', value: 180 - a - b }, steps: ['The angles of a triangle add to 180°.', `180 − ${a} − ${b} = ${180 - a - b}`] };
      return { text: `A triangle has inside angles ${a}° and ${b}°. What is the outside (exterior) angle next to the third angle, in degrees?`, answer: { kind: 'num', value: a + b }, steps: ['An exterior angle equals the two far inside angles added.', `${a} + ${b} = ${a + b}`] };
    },
  },
  {
    id: 'geo-polygon', grade: 'geo', strand: 'Geometry', title: 'Angles in polygons', sample: 'hexagon: 720°',
    gen: (r) => {
      const [n, name] = pick(r, [[4, 'quadrilateral'], [5, 'pentagon'], [6, 'hexagon'], [8, 'octagon'], [10, 'decagon'], [12, 'dodecagon']] as const);
      const sum = (n - 2) * 180;
      if (r() < 0.5) return { text: `What do the inside angles of ${name === 'octagon' ? 'an' : 'a'} ${name} add up to, in degrees?`, answer: { kind: 'num', value: sum }, steps: [`(sides − 2) × 180 = (${n} − 2) × 180.`, `${sum}`] };
      return { text: `What is each inside angle of a regular ${name}, in degrees?`, answer: { kind: 'num', value: tidy(sum / n), keys: ['.'] }, steps: [`All angles: (${n} − 2) × 180 = ${sum}.`, `Each: ${sum} ÷ ${n} = ${show(tidy(sum / n))}`] };
    },
  },
  {
    id: 'geo-similar', grade: 'geo', strand: 'Geometry', title: 'Similar triangles', sample: 'scale factor',
    gen: (r) => {
      const [a, b] = [int(r, 2, 12), int(r, 2, 12)];
      const k = pick(r, [2, 3, 4, 1.5, 2.5]);
      return { text: `Two triangles are similar. The small one has sides ${a} and ${b}. The big one's side matching ${a} is ${show(tidy(a * k))}. How long is the big side matching ${b}?`, answer: { kind: 'num', value: tidy(b * k), keys: ['.'] }, steps: [`Scale factor: ${show(tidy(a * k))} ÷ ${a} = ${show(k)}.`, `${b} × ${show(k)} = ${show(tidy(b * k))}`] };
    },
  },
  {
    id: 'geo-surface', grade: 'geo', strand: 'Measurement', title: 'Surface area of boxes', sample: '2(lw + lh + wh)',
    gen: (r) => {
      const [l, w, h] = [int(r, 2, 10), int(r, 2, 10), int(r, 2, 10)];
      const sa = 2 * (l * w + l * h + w * h);
      return { text: 'What is the surface area, in square units?', visual: { kind: 'prism', l, w, h }, answer: { kind: 'num', value: sa }, steps: [`Three pairs of faces: ${l}×${w}, ${l}×${h}, ${w}×${h}.`, `2 × (${l * w} + ${l * h} + ${w * h}) = ${sa}`] };
    },
  },
  {
    id: 'geo-distance', grade: 'geo', strand: 'Geometry', title: 'Distance between points', sample: '(1, 2) to (4, 6)',
    gen: (r) => {
      const [a, b, c] = pick(r, TRIPLES);
      const [x1, y1] = [int(r, -6, 4), int(r, -6, 4)];
      const sx = r() < 0.5 ? 1 : -1;
      const sy = r() < 0.5 ? 1 : -1;
      const [x2, y2] = r() < 0.5 ? [x1 + sx * a, y1 + sy * b] : [x1 + sx * b, y1 + sy * a];
      return { text: 'How far apart are the points?', big: `(${show(x1)}, ${show(y1)}) and (${show(x2)}, ${show(y2)})`, answer: { kind: 'num', value: c }, steps: [`Across: ${Math.abs(x2 - x1)}. Up or down: ${Math.abs(y2 - y1)}.`, `√(${(x2 - x1) ** 2} + ${(y2 - y1) ** 2}) = √${c * c} = ${c}`] };
    },
  },
  {
    id: 'geo-midpoint', grade: 'geo', strand: 'Geometry', title: 'Midpoint', sample: 'halfway between',
    gen: (r) => {
      const [x1, y1, x2, y2] = [int(r, -9, 9), int(r, -9, 9), int(r, -9, 9), int(r, -9, 9)];
      const [mx, my] = [tidy((x1 + x2) / 2), tidy((y1 + y2) / 2)];
      return { text: 'What is the midpoint? Type x,y.', big: `(${show(x1)}, ${show(y1)}) and (${show(x2)}, ${show(y2)})`, answer: { kind: 'pair', a: mx, b: my, keys: ['-', '.'] }, steps: ['Average the x values, then the y values.', `(${show(mx)}, ${show(my)})`] };
    },
  },
  {
    id: 'geo-special-tri', grade: 'geo', strand: 'Geometry', title: 'Special right triangles', sample: '30-60-90',
    gen: (r) => {
      const s = int(r, 2, 12);
      if (r() < 0.5) return { text: `In a 30-60-90 triangle, the shortest side is ${s}. How long is the hypotenuse?`, answer: { kind: 'num', value: 2 * s }, steps: ['In a 30-60-90 triangle the hypotenuse is twice the shortest side.', `${2 * s}`] };
      const right = `${s}√2`;
      return { text: `A 45-45-90 triangle has legs of ${s}. How long is the hypotenuse?`, answer: choice(r, right, [`${2 * s}`, `${s}√3`, `${s * s}`]), steps: ['In a 45-45-90 triangle the hypotenuse is leg × √2.', right] };
    },
  },
  {
    id: 'geo-arc', grade: 'geo', strand: 'Geometry', title: 'Arcs and sectors', sample: '90° of a circle',
    gen: (r) => {
      const deg = pick(r, [30, 45, 60, 90, 120, 180, 270]);
      const rad = int(r, 2, 12);
      const area = r() < 0.5;
      const whole = area ? 3.14 * rad * rad : 2 * 3.14 * rad;
      // Work in whole hundredths: 2.355 as a float is 2.35499..., which would round down.
      const v = Math.round(((area ? 314 * rad * rad : 628 * rad) * deg) / 360) / 100;
      return { text: `Use 3.14 for π. A circle has radius ${rad}. What is the ${area ? 'area of a sector' : 'length of an arc'} of ${deg}°? Round to the nearest hundredth.`, answer: { kind: 'num', value: v, keys: ['.'] }, steps: [`${deg}° is ${deg}/360 of the circle.`, `${area ? 'Area' : 'Circumference'}: ${show(tidy(whole))}.`, `${show(tidy(whole))} × ${deg}/360 ${((area ? 314 * rad * rad : 628 * rad) * deg) % 360 === 0 ? '=' : '≈'} ${show(v)}`] };
    },
  },
  {
    id: 'geo-volume', grade: 'geo', strand: 'Measurement', title: 'Volume of prisms and pyramids', sample: '⅓ × base × height',
    gen: (r) => {
      const [l, w] = [int(r, 2, 12), int(r, 2, 12)];
      const h = 3 * int(r, 1, 6);
      return r() < 0.5
        ? { text: `A pyramid has a rectangle base ${l} by ${w} and height ${h}. What is its volume?`, answer: { kind: 'num', value: (l * w * h) / 3 }, steps: ['Pyramid volume = ⅓ × base area × height.', `⅓ × ${l * w} × ${h} = ${(l * w * h) / 3}`] }
        : { text: `A triangular prism has a triangle base with base ${2 * l} and height ${w}, and length ${h}. What is its volume?`, answer: { kind: 'num', value: l * w * h }, steps: [`Triangle area: ${2 * l} × ${w} ÷ 2 = ${l * w}.`, `× length ${h} = ${l * w * h}`] };
    },
  },
];
