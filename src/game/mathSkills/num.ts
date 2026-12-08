// Small number helpers for the skill generators and answer checks.

import type { Answer, Rand } from './types';

export const int = (rand: Rand, lo: number, hi: number): number => lo + Math.floor(rand() * (hi - lo + 1));
export const pick = <T>(rand: Rand, list: readonly T[]): T => list[Math.floor(rand() * list.length)];
export const shuffle = <T>(rand: Rand, list: readonly T[]): T[] => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export const gcd = (a: number, b: number): number => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a || 1;
};
export const lcm = (a: number, b: number): number => Math.abs(a * b) / gcd(a, b);
/** Rounds away floating-point dust: 0.1 + 0.2 becomes 0.3. */
export const tidy = (x: number): number => Math.round(x * 1e9) / 1e9;
/** A number the way the game writes it: minus sign, no trailing zeros, thousands commas. */
export function show(x: number): string {
  const t = tidy(x);
  const neg = t < 0;
  const [whole, dec] = String(Math.abs(t)).split('.');
  const grouped = whole.length > 4 ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : whole;
  return `${neg ? '−' : ''}${grouped}${dec ? '.' + dec : ''}`;
}
/** A signed number in brackets when negative, for sums like 5 + (−3). */
export const showP = (x: number): string => (x < 0 ? `(${show(x)})` : show(x));
/** A term like 3x, written the way algebra does: x, −x, 3x (never 1x). */
export const term = (k: number, v = 'x'): string => (k === 1 ? v : k === -1 ? `−${v}` : `${show(k)}${v}`);
/** " + 3" or " − 3" after a term, and nothing for 0; with v, " + 3x", " − x". */
export const plus = (k: number, v = ''): string => (k === 0 ? '' : ` ${k < 0 ? '−' : '+'} ${Math.abs(k) === 1 && v ? '' : show(Math.abs(k))}${v}`);
/** "1 group", "3 groups": a count with its word. */
export const count = (n: number, one: string, many = `${one}s`): string => `${show(n)} ${n === 1 ? one : many}`;
export function fracText(n: number, d: number): string {
  if (d < 0) [n, d] = [-n, -d];
  return d === 1 ? show(n) : `${n < 0 ? '−' : ''}${Math.abs(n)}/${d}`;
}
export function simplify(n: number, d: number): [number, number] {
  const g = gcd(n, d);
  const s = d < 0 ? -1 : 1;
  // "+ 0" turns a −0 (0 over a negative) into a plain 0.
  return [(s * n) / g + 0, (s * d) / g];
}

/** Reads what the rider typed: whole numbers, decimals, fractions, and two numbers split by a comma. */
export function parseTyped(typed: string): { n: number; d: number }[] | null {
  const parts = typed.replace(/−/g, '-').split(',');
  if (parts.length > 2) return null;
  const out: { n: number; d: number }[] = [];
  for (const raw of parts) {
    const p = raw.trim();
    if (!p) return null;
    const m = /^(-?\d+(?:\.\d+)?)(?:\/(-?\d+))?$/.exec(p) ?? /^(-?\.\d+)$/.exec(p);
    if (!m) return null;
    if (m[2] !== undefined) {
      if (m[1].includes('.')) return null;
      const d = Number(m[2]);
      if (d === 0) return null;
      out.push({ n: Number(m[1]), d });
    } else out.push({ n: Number(m[1]), d: 1 });
  }
  return out;
}

/** The most characters the answer pad takes. */
export const PAD_MAX = 14;

/** True when the answer pad takes key `k` after `typed` (extras are the pad's keys beyond 0-9). */
export function padAccepts(extras: readonly string[], typed: string, k: string): boolean {
  if (typed.length >= PAD_MAX) return false;
  if (/^\d$/.test(k)) return true;
  if (!extras.includes(k)) return false;
  // A minus only starts a number; one point and one bar per number; one comma.
  const last = typed.split(',').pop() ?? '';
  if (k === '-') return last === '';
  if (k === '.') return !(last.includes('.') || last.includes('/'));
  if (k === '/') return !(last === '' || last === '-' || last.includes('/') || last.includes('.'));
  if (k === ',') return !(typed.includes(',') || last === '' || last === '-');
  return false;
}

const same = (a: { n: number; d: number }, value: number): boolean => Math.abs(a.n / a.d - value) < 1e-9;

/** True when a typed answer is right. Equal values count, except where lowest terms are asked for. */
export function checkTyped(ans: Answer, typed: string): boolean {
  if (ans.kind === 'choice') return false;
  const got = parseTyped(typed);
  if (!got) return false;
  if (ans.kind === 'pair') return got.length === 2 && same(got[0], ans.a) && same(got[1], ans.b);
  if (got.length !== 1) return false;
  const g = got[0];
  if (ans.kind === 'num') {
    if (!same(g, ans.value)) return false;
    return !ans.simplest || g.d === 1 || gcd(g.n, g.d) === 1;
  }
  if (!same(g, ans.n / ans.d)) return false;
  if (!ans.simplest) return true;
  // Lowest terms: a whole number answer may be typed as a whole number.
  if (g.d === 1) return true;
  return gcd(g.n, g.d) === 1 && g.d > 0;
}

/** The right answer as the rider would type it (also what the steps end with). */
export function answerText(ans: Answer): string {
  if (ans.kind === 'choice') return ans.options[ans.correct];
  if (ans.kind === 'pair') return `(${show(ans.a)}, ${show(ans.b)})`;
  if (ans.kind === 'frac') {
    const [n, d] = ans.simplest ? simplify(ans.n, ans.d) : [ans.n, ans.d];
    return fracText(n, d);
  }
  return show(ans.value);
}

/** Builds a multiple-choice answer: the right one plus distinct wrong ones, shuffled. */
export function choice(rand: Rand, right: string, wrong: string[]): Answer {
  const opts = [right];
  for (const w of wrong) if (!opts.includes(w)) opts.push(w);
  const options = shuffle(rand, opts.slice(0, 4));
  return { kind: 'choice', options, correct: options.indexOf(right) };
}

const PLACES = ['Ones', 'Tens', 'Hundreds', 'Thousands', 'Ten thousands', 'Hundred thousands', 'Millions'];

/** Column by column steps for adding or taking away whole numbers, ones first, with carries and borrows. */
export function columnSteps(a: number, b: number, op: '+' | '−'): string[] {
  const da = String(a).split('').reverse().map(Number);
  const db = String(b).split('').reverse().map(Number);
  const steps: string[] = [];
  let carry = 0;
  for (let i = 0; i < da.length || (op === '+' && (i < db.length || carry)); i++) {
    const x = da[i] ?? 0;
    const y = db[i] ?? 0;
    const place = PLACES[i] ?? `Place ${i + 1}`;
    if (op === '+') {
      const sum = x + y + carry;
      if (i >= da.length && i >= db.length) {
        steps.push(`${place}: write the carried 1.`);
        break;
      }
      const parts = `${x} + ${y}${carry ? ' + 1 carried' : ''}`;
      steps.push(sum >= 10 ? `${place}: ${parts} = ${sum}. Write ${sum % 10}, carry 1.` : `${place}: ${parts} = ${sum}.`);
      carry = sum >= 10 ? 1 : 0;
    } else {
      const top = x - carry;
      if (i >= db.length && !carry) {
        if (i === da.length - 1 && top === 0) break;
        steps.push(`${place}: bring down ${top}.`);
        continue;
      }
      if (top < 0) {
        // A 0 that has to lend: it borrows from the next place first.
        steps.push(`${place}: 0 has to lend, so it borrows too: 10 − 1 = 9, then 9 − ${y} = ${9 - y}.`);
        carry = 1;
      } else if (i === da.length - 1 && top - y === 0 && i >= db.length - 1) {
        steps.push(`${place}: ${carry ? `${x} − 1 borrowed = ${top}, ` : ''}nothing left here.`);
      } else if (top < y) {
        steps.push(`${place}: ${carry ? `${x} − 1 borrowed = ${top}, ` : ''}${top} is less than ${y}, so borrow: ${top + 10} − ${y} = ${top + 10 - y}.`);
        carry = 1;
      } else {
        steps.push(`${place}: ${carry ? `${x} − 1 borrowed = ${top}, ` : ''}${top} − ${y} = ${top - y}.`);
        carry = 0;
      }
    }
  }
  return steps;
}
