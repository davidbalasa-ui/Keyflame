// Math questions in words a speech voice reads well: "48 ÷ 6" becomes "48 divided by 6", "3/4"
// becomes "3 fourths", "☐ × 6 = 42" becomes "what number times 6 equals 42". Returns null when
// something is left that a voice would read badly, so the 🔊 button only shows where it helps.

import { answerText } from './mathSkills/num';
import type { Problem } from './mathSkills/types';

const ORD: Record<number, [string, string]> = {
  2: ['half', 'halves'],
  3: ['third', 'thirds'],
  4: ['fourth', 'fourths'],
  5: ['fifth', 'fifths'],
  6: ['sixth', 'sixths'],
  7: ['seventh', 'sevenths'],
  8: ['eighth', 'eighths'],
  9: ['ninth', 'ninths'],
  10: ['tenth', 'tenths'],
  12: ['twelfth', 'twelfths'],
  100: ['hundredth', 'hundredths'],
};

function fraction(n: string, d: string): string {
  const o = ORD[Number(d)];
  if (!o) return `${n} over ${d}`;
  return `${n} ${Number(n) === 1 ? o[0] : o[1]}`;
}

const UNITS: Array<[RegExp, string]> = [
  [/(\d)\s?cm²/g, '$1 square centimeters'],
  [/(\d)\s?m²/g, '$1 square meters'],
  [/(\d)\s?cm³/g, '$1 cubic centimeters'],
  [/(\d)\s?km\b/g, '$1 kilometers'],
  [/(\d)\s?cm\b/g, '$1 centimeters'],
  [/(\d)\s?mm\b/g, '$1 millimeters'],
  [/(\d)\s?m\b/g, '$1 meters'],
  [/(\d)\s?kg\b/g, '$1 kilograms'],
  [/(\d)\s?g\b/g, '$1 grams'],
  [/(\d)\s?mL\b/g, '$1 milliliters'],
  [/(\d)\s?L\b/g, '$1 liters'],
  [/(\d)\s?ft\b/g, '$1 feet'],
  [/(\d)\s?yd\b/g, '$1 yards'],
  [/(\d)\s?lb\b/g, '$1 pounds'],
  [/(\d)\s?oz\b/g, '$1 ounces'],
  [/(\d)\s?min\b/g, '$1 minutes'],
  [/\bin cm\b/g, 'in centimeters'],
  [/\bin m\b/g, 'in meters'],
  [/\bin km\b/g, 'in kilometers'],
  [/\bin kg\b/g, 'in kilograms'],
  [/\bin g\b/g, 'in grams'],
  [/\bin mL\b/g, 'in milliliters'],
  [/\bin L\b/g, 'in liters'],
  [/\bin ft\b/g, 'in feet'],
];

/** One line of math or words, said out loud. */
export function sayLine(line: string): string {
  let s = ` ${line} `;
  s = s.replace(/[☐□]\s*\/\s*(\d+)/g, (_, d: string) => (ORD[Number(d)] ? ` how many ${ORD[Number(d)][1]} ` : ` what number over ${d} `));
  s = s.replace(/☐|□|\?(?=\s*[×÷+−=-])/g, ' what number ');
  s = s.replace(/_{2,}/g, ' blank ');
  s = s.replace(/(\d+)\s*\/\s*(\d+)/g, (_, n: string, d: string) => fraction(n, d));
  for (const [re, w] of UNITS) s = s.replace(re, w);
  s = s.replace(/(\d)²/g, '$1 squared').replace(/(\d)³/g, '$1 cubed');
  s = s.replace(/([a-z])²/g, '$1 squared').replace(/([a-z])³/g, '$1 cubed');
  s = s
    .replace(/×|·/g, ' times ')
    .replace(/÷/g, ' divided by ')
    .replace(/(^|[\s(=])[−-](?=\d)/g, '$1negative ')
    .replace(/\s[−-]\s|−/g, ' minus ')
    .replace(/\+/g, ' plus ')
    .replace(/≠/g, ' is not equal to ')
    .replace(/≈/g, ' is about ')
    .replace(/≤/g, ' is less than or equal to ')
    .replace(/≥/g, ' is greater than or equal to ')
    .replace(/</g, ' is less than ')
    .replace(/>/g, ' is greater than ')
    .replace(/=/g, ' equals ')
    .replace(/°/g, ' degrees ')
    .replace(/%/g, ' percent ')
    .replace(/√/g, ' the square root of ')
    .replace(/π/g, ' pi ')
    .replace(/∠/g, ' angle ')
    .replace(/[“”"]/g, '')
    .replace(/…/g, '...');
  return s.replace(/\s+/g, ' ').trim();
}

/** What a voice says for a question (and its choices), or null if it would read badly. */
export function speakMath(p: Problem): string | null {
  const parts = p.text.split('\n').map(sayLine);
  if (p.big) parts.push(sayLine(p.big));
  if (p.answer.kind === 'choice') {
    const opts = p.answer.options.map(sayLine);
    parts.push(`Is it ${opts.slice(0, -1).join(', ')}, or ${opts[opts.length - 1]}?`);
  }
  const text = parts
    .filter(Boolean)
    .map((x) => (/[.?!:]$/.test(x) ? x : `${x}.`))
    .join(' ');
  return speakable(text) ? text : null;
}

/** True when only words, numbers and plain punctuation are left. */
export const speakable = (text: string): boolean => /^[A-Za-z0-9 .,?!:;'’$()]*$/.test(text);

/** The worked steps (and, after a miss, the answer first) said out loud, or null if they'd read badly. */
export function speakSteps(p: Problem, withAnswer: boolean): string | null {
  const parts = p.steps.map(sayLine);
  if (withAnswer) parts.unshift(`The answer is ${sayLine(answerText(p.answer))}`);
  const text = parts
    .filter(Boolean)
    .map((x) => (/[.?!:]$/.test(x) ? x : `${x}.`))
    .join(' ');
  return speakable(text) ? text : null;
}
