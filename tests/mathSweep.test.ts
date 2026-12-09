// A sweep over every math skill, level and story: builds seeded problems and checks what a kid
// would see and type. Anything listed here is a real bug in a generator, not a style note.

import { describe, expect, it } from 'vitest';
import { GRADES, skillsIn } from '../src/game/mathSkills/catalog';
import { answerText, checkTyped, padAccepts, show } from '../src/game/mathSkills/num';
import { storyFor } from '../src/game/mathSkills/stories/index';
import { WORLDS } from '../src/game/mathSkills/stories/world';
import { mulberry32 } from '../src/game/mathSeed';
import type { Answer, Problem, Visual } from '../src/game/mathSkills/types';
import type { TribeId } from '../src/game/dragons';

const RUNS = 120;
const TRIBES = Object.keys(WORLDS) as TribeId[];

/** Thousands commas out, mixed numbers and signs into plain JavaScript. */
function toJs(expr: string): string | null {
  let e = expr.replace(/(\d),(?=\d{3}(?!\d))/g, '$1').trim();
  if (/,/.test(e)) return null;
  e = e.replace(/(\d+) (\d+)\/(\d+)/g, '($1+$2/$3)');
  if (/\d\s+\d/.test(e) || /\d\s*\(|\)\s*[\d(]/.test(e)) return null;
  return e.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/');
}
function evalJs(expr: string): number | null {
  const js = toJs(expr);
  if (js === null || !/\d/.test(js)) return null;
  try {
    const v = Function(`"use strict";return (${js})`)() as unknown;
    return typeof v === 'number' && Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

const MATH = '[\\d.,\\s+−×÷()/]';
/** Every "sum = number" a line states, worked out again. Returns the ones that are wrong. */
export function wrongSums(line: string): string[] {
  const bad: string[] = [];
  const parts = line.split('=');
  for (let i = 0; i + 1 < parts.length; i++) {
    const lm = new RegExp(`(${MATH}+)$`).exec(parts[i]);
    if (!lm) continue;
    let left = lm[1];
    // A list like "3, 4 + 5": only the part after the last list comma is the sum.
    left = left.replace(/(\d),(?=\d{3}(?!\d))/g, '$1\u0001');
    left = left.slice(left.lastIndexOf(',') + 1).replace(/\u0001/g, ',');
    const before = parts[i].slice(0, lm.index).trimEnd().slice(-1);
    left = left.trim().replace(/^[.)]+\s*/, '');
    if (!/[+−×÷]/.test(left.slice(1)) && !/\d\/\d.*[+−×÷]/.test(left)) continue;
    if (/^[+×÷/]/.test(left)) continue;
    if (/^−/.test(left) && /[\p{L}\d)²³%°]/u.test(before)) continue;
    if (/[\p{L}²³%°√π$]/u.test(before) && lm.index > 0 && !/\s/.test(parts[i][lm.index] ?? ' ')) continue;
    const rm = new RegExp(`^\\s*(${MATH}+)`).exec(parts[i + 1]);
    if (!rm) continue;
    const after = parts[i + 1].slice(rm[0].length);
    let right = rm[1].trim().replace(/[.,]+$/, '').trim();
    if (/[+−×÷(/]$/.test(right)) continue;
    // "= 3x", "= 3 r 2", "= 50%", "= 3² ..." are not a plain number.
    if (/^[\p{L}²³%°√π]/u.test(after) && !/\s$/.test(rm[0])) continue;
    if (/^R\d/.test(after)) continue;
    if (/^(r|R|remainder|rem|and|with|tens?|ones?|hundreds?|tenths?|hundredths?|thousands?|thousandths?|out of|over|to the|squared|cubed|percent|groups?|times|×|÷)\b/.test(after)) continue;
    if (/^[%²³°]/.test(after)) continue;
    const a = evalJs(left);
    const b = evalJs(right);
    if (a === null || b === null) continue;
    if (Math.abs(a - b) > 1e-6 * Math.max(1, Math.abs(a))) bad.push(`${left} = ${right}`);
  }
  return bad;
}

/** The value of a choice option that is only a number, fraction or percent. */
function optionValue(o: string): number | null {
  const t = o.trim().replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/−/g, '-');
  let m = /^(-?\d+(?:\.\d+)?)$/.exec(t);
  if (m) return Number(m[1]);
  m = /^(-?\d+)\/(\d+)$/.exec(t);
  if (m && Number(m[2]) !== 0) return Number(m[1]) / Number(m[2]);
  return null;
}

/** A choice like "3x − 4", "(x + 2)(x − 3)" or "y = 2x + 1" as a function of x. */
function exprFn(o: string): ((x: number) => number) | null {
  let e = o.replace(/^y = /, '').replace(/\s+/g, '');
  if (!/x/.test(e) || !/^[\dx.+−()²³]+$/.test(e)) return null;
  e = e.replace(/−/g, '-').replace(/²/g, '**2').replace(/³/g, '**3').replace(/(\d)(x|\()/g, '$1*$2').replace(/\)\(/g, ')*(').replace(/x\(/g, 'x*(').replace(/-x\*\*/g, '-1*x**');
  try {
    const f = Function('x', `"use strict";return (${e})`) as (x: number) => number;
    return Number.isFinite(f(1.7)) ? f : null;
  } catch {
    return null;
  }
}

const NOT_PLURAL = /^(less|is|plus|minus|times|has|was|as|its|equals|makes|gives|leaves|stays|goes|this|needs|means|fits|ones|tens|hundreds|thousands|tenths|hundredths|thousandths|across|s|shows|takes|gets|comes|becomes|does|always|lands|sits|moves|turns|us|is|costs|holds|matches|ends|starts|plus|class|glass|cross|pass|days?|gas|bus|yes|units|reaches)$/;

function textIssues(raw: string, where: string): string[] {
  const out: string[] = [];
  // The big line spaces out boxes and point lists on purpose.
  const s = where === 'big' ? raw.replace(/ {2}/g, ' ') : raw;
  const add = (rule: string): void => void out.push(`${rule} in ${where}: "${s}"`);
  if (/NaN|undefined|Infinity|null|\[object|\$\{|[{}]|%[sd]\b/.test(s)) add('junk');
  if (/\d\.\d{7,}/.test(s) || /\de[+-]?\d/.test(s)) add('floating junk');
  if (/(^|[^\d.,])[−-]0(?![.\d])/.test(s)) add('minus zero');
  if (/ {2,}/.test(s) || /^\s|\s$/.test(s)) add('spacing');
  if (/\s[.,;!](\s|$)/.test(s) || (where !== 'big' && /\s[:?](\s|$)/.test(s)) || /\.\.(?!\.)|,,|\( | \)/.test(s)) add('punctuation');
  const one = /(?:^|[^\d.,/−-])1 ([a-z]+s)\b/.exec(s);
  if (one && !NOT_PLURAL.test(one[1]) && !/ss$/.test(one[1])) add(`plural "1 ${one[1]}"`);
  if (/\b[Aa] (8|11|18|8\d)\b(?![.,]\d)/.test(s) || /\b[Aa]n (?!8|11\b|18\b)\d/.test(s)) add('a/an');
  if (/[+−×÷] [−-]\d/.test(s)) add('bare negative after a sign');
  if (/(^|[\s(=])-[\d(a-z]/.test(s)) add('keyboard hyphen used as a minus');
  if (/\b[Aa] [aeio][a-z]/.test(s.replace(/\b[Aa] (one|once)\b/g, '')) || /\b[Aa]n [bcdfgjklmnpqrstvwyz]/.test(s)) add('a/an');
  if (/[+−] 0(?![.\d])|\b0 [+−×] /.test(s) && where !== 'steps' && where !== 'text') add('adds or takes away 0');
  if (/(^|[^\d.,])[01][a-z]\b(?!\))/.test(s.replace(/by 5s, then 1s/, '')) || /[a-z\d)]¹(?![⁰¹²³⁴-⁹])/.test(s)) add('coefficient 1 or 0 written out');
  return out;
}

function visualIssues(v: Visual): string[] {
  const out: string[] = [];
  const bad = (why: string): void => void out.push(`picture ${v.kind}: ${why} ${JSON.stringify(v)}`);
  for (const [k, x] of Object.entries(v)) {
    if (typeof x === 'number' && !Number.isFinite(x)) bad(`${k} is not a number`);
    if (typeof x === 'string') out.push(...textIssues(x, `picture ${k}`));
  }
  const whole = (...xs: number[]): boolean => xs.every((x) => Number.isInteger(x) && x >= 0);
  if (v.kind === 'clock' && !(whole(v.h, v.m) && v.h >= 1 && v.h <= 12 && v.m < 60)) bad('not a clock time');
  if (v.kind === 'fracBar' && !(whole(v.parts, v.shaded) && v.parts >= 1 && v.shaded <= v.parts)) bad('shaded more than its parts');
  if (v.kind === 'numberLine' && !(v.max > v.min && v.step > 0 && (v.mark === undefined || (v.mark >= v.min && v.mark <= v.max)))) bad('mark off the line');
  if (v.kind === 'numberLine' && (v.max - v.min) / v.step > 24) bad('too many ticks');
  if ((v.kind === 'rect' || v.kind === 'logRect' || v.kind === 'areaModel') && !(v.w > 0 && v.h > 0)) bad('no size');
  if (v.kind === 'angle' && !(v.deg > 0 && v.deg < 360)) bad('angle out of range');
  if (v.kind === 'parallel' && !(v.deg > 0 && v.deg < 180)) bad('angle out of range');
  if (v.kind === 'grid') for (const p of v.points) if (Math.abs(p.x) > v.size || Math.abs(p.y) > v.size || (!v.centered && (p.x < 0 || p.y < 0))) bad('point off the grid');
  if (v.kind === 'bars' && !(v.labels.length === v.values.length && v.values.every((x) => x >= 0 && Number.isFinite(x)) && v.step > 0)) bad('bars do not match labels');
  if (v.kind === 'dots' && !(whole(v.rows, v.cols) && v.rows >= 1 && v.cols >= 1 && v.rows * v.cols <= 144)) bad('dot array');
  if (v.kind === 'blocks' && !whole(v.hundreds, v.tens, v.ones)) bad('blocks');
  if (v.kind === 'prism' && !(v.l > 0 && v.w > 0 && v.h > 0)) bad('no size');
  if (v.kind === 'circle' && !(v.r > 0)) bad('no size');
  if (v.kind === 'meteors' && !(whole(v.count, v.shots) && v.count >= 1 && v.shots >= 1)) bad('meteors');
  if (v.kind === 'nests' && !(whole(v.nests, v.total) && v.nests >= 1 && (v.each === undefined || v.each * v.nests <= v.total))) bad('nests hold more than the total');
  if (v.kind === 'hoard' && !(whole(v.a, v.b ?? 0) && (v.op !== '−' || (v.b ?? 0) <= v.a))) bad('takes away more than the pile');
  if (v.kind === 'logs' && !(whole(v.sides) && v.sides >= 3 && v.len > 0)) bad('logs');
  return out;
}

/** The keys a kid presses for this answer, one character each. */
const keysFor = (a: Exclude<Answer, { kind: 'choice' }>): string =>
  answerText(a).replace(/[()\s]/g, '').replace(/−/g, '-').replace(/(\d),(?=\d{3}(?!\d))/g, '$1');

function answerIssues(p: Problem, lowGrade: boolean): string[] {
  const out: string[] = [];
  const a = p.answer;
  if (a.kind === 'choice') {
    if (a.options.length < 2 || a.options.length > 4) out.push(`choice count ${a.options.length}`);
    if (!Number.isInteger(a.correct) || a.correct < 0 || a.correct >= a.options.length) out.push('no correct choice');
    const norm = a.options.map((o) => o.trim().toLowerCase().replace(/\s+/g, ' '));
    if (new Set(norm).size !== norm.length || norm.some((o) => !o)) out.push(`same choice twice: ${a.options.join(' | ')}`);
    const canon = a.options.map((o) => o.replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/\d+\.\d+/g, (m) => String(Number(m))).replace(/\s+/g, ''));
    if (new Set(canon).size !== canon.length) out.push(`two choices read the same: ${a.options.join(' | ')}`);
    // Choices that are expressions in x: two that are equal for every x are the same answer.
    const fx = a.options.map(exprFn);
    if (fx.every((f) => f)) {
      for (let i = 0; i < fx.length; i++)
        for (let j = i + 1; j < fx.length; j++) if ([1.7, -2.3, 4.1].every((x) => Math.abs(fx[i]!(x) - fx[j]!(x)) < 1e-9)) out.push(`two choices are the same expression: ${a.options.join(' | ')}`);
    }
    const vals = a.options.map(optionValue);
    for (let i = 0; i < vals.length; i++)
      for (let j = i + 1; j < vals.length; j++) if (vals[i] !== null && vals[j] !== null && Math.abs(vals[i]! - vals[j]!) < 1e-9) out.push(`two choices are equal: ${a.options.join(' | ')}`);
    a.options.forEach((o) => out.push(...textIssues(o, 'choice')));
    return out;
  }
  const nums = a.kind === 'num' ? [a.value] : a.kind === 'frac' ? [a.n, a.d] : [a.a, a.b];
  if (nums.some((x) => !Number.isFinite(x) || Object.is(x, -0))) out.push(`answer is not a clean number: ${nums.join(', ')}`);
  if (a.kind === 'frac' && (a.d <= 0 || !Number.isInteger(a.n) || !Number.isInteger(a.d))) out.push(`odd fraction ${a.n}/${a.d}`);
  if (a.kind !== 'frac' && nums.some((x) => Math.abs(x * 1e6 - Math.round(x * 1e6)) > 1e-6)) out.push(`answer has more than 6 decimals: ${nums.join(', ')}`);
  if (lowGrade && nums.some((x) => x < 0)) out.push(`negative answer in a low grade: ${nums.join(', ')}`);
  const typed = keysFor(a);
  out.push(...textIssues(answerText(a), 'answer'));
  if (!checkTyped(a, typed)) out.push(`the shown answer "${typed}" is marked wrong`);
  const extras: string[] = [...(a.keys ?? []), ...(a.kind === 'pair' ? [','] : [])];
  let soFar = '';
  for (const k of typed) {
    if (!padAccepts(extras, soFar, k)) {
      out.push(`cannot type "${typed}" on its pad (keys: ${extras.join(' ') || 'digits only'})`);
      break;
    }
    soFar += k;
  }
  return out;
}

function problemIssues(p: Problem, lowGrade: boolean): string[] {
  const out: string[] = [];
  out.push(...textIssues(p.text.replace(/\n/g, ' '), 'text'));
  if (!/^[\p{Lu}\d"(−$]/u.test(p.text) && !/^([a-z]\(|[xy] )/.test(p.text)) out.push(`text starts lowercase: "${p.text}"`);
  if (/[.?!] [a-z]/.test(p.text.replace(/\b(vs|e\.g|i\.e)\. /g, ''))) out.push(`sentence starts lowercase: "${p.text}"`);
  if (p.big !== undefined) for (const line of p.big.split('\n')) out.push(...textIssues(line, 'big'));
  if (!p.steps.length) out.push('no steps');
  p.steps.forEach((s) => out.push(...textIssues(s, 'steps')));
  if (p.visual) out.push(...visualIssues(p.visual));
  if (p.model) out.push(...visualIssues(p.model));
  out.push(...answerIssues(p, lowGrade));
  for (const line of [...p.steps, ...(p.big ?? '').split('\n'), ...p.text.split('\n')]) for (const w of wrongSums(line)) out.push(`wrong sum "${w}" in "${line}"`);
  const a = p.answer;
  if (p.text.length > 230) out.push(`wordy: ${p.text.length} characters`);
  // The big line, when it is plain arithmetic, is the answer.
  if (p.big && a.kind === 'num' && /^[\d,.\s+−×÷()]+$/.test(p.big) && /[+−×÷]/.test(p.big) && !/round|estimat|about|remainder|left over|compare|closest|nearest|first|which|check/i.test(p.text)) {
    const v = evalJs(p.big);
    if (v !== null && Math.abs(v - a.value) > 1e-6) out.push(`big line ${p.big} is ${show(v)}, answer says ${show(a.value)}`);
  }
  return out;
}

describe('math sweep', () => {
  it('the sum checker itself catches a wrong sum and passes right ones', () => {
    expect(wrongSums('Tens: 3 + 4 = 8.')).toEqual(['3 + 4 = 8']);
    expect(wrongSums('6 × 7 = 42, then 42 + 1,000 = 1,042.')).toEqual([]);
    expect(wrongSums('1/2 + 1/4 = 3/4')).toEqual([]);
    expect(wrongSums('2x + 3 = 7 and x = 2')).toEqual([]);
    expect(wrongSums('17 ÷ 5 = 3 r 2')).toEqual([]);
    expect(wrongSums('(−3) + 5 = 2, and 2 × 4 = 9')).toEqual(['2 × 4 = 9']);
  });

  for (const g of GRADES) {
    it(`${g.label}: every skill, level and story holds up`, () => {
      const found = new Map<string, string>();
      const low = ['2', '3', '4', '5'].includes(g.id);
      for (const skill of skillsIn(g.id)) {
        for (const level of [0, 1, 2] as const) {
          const seen = new Set<string>();
          const spots = new Set<number>();
          for (let i = 0; i < RUNS; i++) {
            const seed = (i + 1) * 2654435761 + level * 97;
            const tribe = TRIBES[i % TRIBES.length];
            const dragon = i % 9 === 8 ? null : { name: 'Sparkwing', tribe };
            const made: Array<[string, Problem]> = [
              ['plain', skill.gen(mulberry32(seed), level)],
              ['story', storyFor(skill.id, mulberry32(seed), level, dragon)!],
            ];
            seen.add(`${made[0][1].text}|${made[0][1].big}|${JSON.stringify(made[0][1].visual ?? 0)}`);
            if (made[0][1].answer.kind === 'choice') spots.add(made[0][1].answer.correct);
            for (const [form, p] of made) {
              for (const issue of problemIssues(p, low)) {
                const key = `${skill.id}: ${issue.replace(/[\d.,]+/g, '#').slice(0, 14)}`;
                if (!found.has(key)) found.set(key, `${skill.id} ${form} L${level}: ${issue}  [${p.text.replace(/\n/g, ' / ')}${p.big ? ` | ${p.big.replace(/\n/g, ' / ')}` : ''}]`);
              }
            }
          }
          if (seen.size < 6) found.set(`${skill.id} L${level} variety`, `${skill.id} L${level}: only ${seen.size} different problems in ${RUNS}`);
          if (spots.size === 1) found.set(`${skill.id} L${level} spot`, `${skill.id} L${level}: the right choice is always in the same place`);
        }
      }
      expect([...found.values()].join('\n')).toBe('');
    });
  }
});
