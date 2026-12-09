// Algebra 1 skills: linear equations and graphs, inequalities, systems, polynomials, factoring,
// quadratics, sequences, exponential growth, absolute value.

import { choice, int, pick, plus, show, showP, term, tidy } from './num';
import type { MathSkill, Problem } from './types';

const nz = (r: () => number, lo: number, hi: number): number => {
  const n = int(r, lo, hi);
  return n === 0 ? hi : n;
};
const signed = (value: number, steps: string[], text: string, big?: string): Problem => ({ text, big, answer: { kind: 'num', value: tidy(value), keys: ['-'] }, steps });
/** "3x", "−x", "x" for a coefficient times a variable. */
/** " + 4" or " − 4", or nothing for 0. */
const lineEq = (m: number, b: number): string => `y = ${term(m)}${plus(b)}`;

export const ALGEBRA1: MathSkill[] = [
  {
    id: 'a1-solve', grade: 'alg1', strand: 'Equations', title: 'Solve linear equations', sample: '3(x − 2) = 2x + 5',
    gen: (r) => {
      const x = nz(r, -12, 12);
      const a = int(r, 2, 6);
      const k = nz(r, -6, 6);
      let c = int(r, 1, 5);
      if (c === a) c = a + 1;
      const d = a * (x + k) - c * x;
      return signed(x, [`Distribute: ${a}x ${a * k < 0 ? '−' : '+'} ${Math.abs(a * k)}.`, `Move x terms together: ${term(a - c)} = ${show(d - a * k)}.`, `x = ${show(x)}`], 'Solve for x.', `${a}(x${plus(k)}) = ${term(c)}${plus(d)}`);
    },
  },
  {
    id: 'a1-literal', grade: 'alg1', strand: 'Equations', title: 'Rearrange formulas', sample: 'solve A = lw for w',
    gen: (r) => {
      const items: Array<[string, string, string, string[]]> = [
        ['A = l × w', 'w', 'w = A ÷ l', ['w = A × l', 'w = l ÷ A', 'w = A − l']],
        ['P = 2l + 2w', 'l', 'l = (P − 2w) ÷ 2', ['l = P − 2w', 'l = (P + 2w) ÷ 2', 'l = P ÷ 2w']],
        ['d = r × t', 't', 't = d ÷ r', ['t = d × r', 't = r ÷ d', 't = d − r']],
        ['y = mx + b', 'x', 'x = (y − b) ÷ m', ['x = y − b ÷ m', 'x = (y + b) ÷ m', 'x = m(y − b)']],
        ['V = l × w × h', 'h', 'h = V ÷ (l × w)', ['h = V × l × w', 'h = V − l − w', 'h = (l × w) ÷ V']],
        ['I = P × r × t', 'r', 'r = I ÷ (P × t)', ['r = I × P × t', 'r = (P × t) ÷ I', 'r = I − P − t']],
        ['C = 2 × π × r', 'r', 'r = C ÷ (2 × π)', ['r = C × 2 × π', 'r = C − 2π', 'r = (2 × π) ÷ C']],
        ['A = b × h ÷ 2', 'b', 'b = 2A ÷ h', ['b = A ÷ 2h', 'b = 2h ÷ A', 'b = 2A − h']],
        ['F = 1.8C + 32', 'C', 'C = (F − 32) ÷ 1.8', ['C = F ÷ 1.8 − 32', 'C = (F + 32) ÷ 1.8', 'C = 1.8(F − 32)']],
        ['y = kx', 'k', 'k = y ÷ x', ['k = y × x', 'k = x ÷ y', 'k = y − x']],
        ['a = (v − u) ÷ t', 'v', 'v = u + a × t', ['v = u − a × t', 'v = a ÷ t + u', 'v = (u + a) × t']],
        ['S = 180(n − 2)', 'n', 'n = S ÷ 180 + 2', ['n = S ÷ 180 − 2', 'n = (S − 2) ÷ 180', 'n = 180S + 2']],
      ];
      const [f, v, right, wrong] = pick(r, items);
      return { text: `Solve for ${v}.`, big: f, answer: choice(r, right, wrong), steps: ['Undo each step around the letter, doing the same to both sides.', right] };
    },
  },
  {
    id: 'a1-ineq', grade: 'alg1', strand: 'Equations', title: 'Multi-step inequalities', sample: '−2(x + 1) ≤ 8',
    gen: (r) => {
      const x = int(r, -9, 9);
      let a = nz(r, -5, 5);
      if (Math.abs(a) === 1) a *= 2;
      const k = nz(r, -5, 5);
      const sign = pick(r, ['<', '>', '≤', '≥']);
      const flip: Record<string, string> = { '<': '>', '>': '<', '≤': '≥', '≥': '≤' };
      const out = a < 0 ? flip[sign] : sign;
      const right = `x ${out} ${show(x)}`;
      return { text: 'Solve.', big: `${show(a)}(x${plus(k)}) ${sign} ${show(a * (x + k))}`, answer: choice(r, right, [`x ${flip[out]} ${show(x)}`, `x ${out} ${show(x + 2 * k || x + 1)}`, `x ${flip[out]} ${show(-x || 1)}`]), steps: [`Divide both sides by ${show(a)}${a < 0 ? ' and flip the sign' : ''}: x${plus(k)} ${out} ${show(x + k)}.`, right] };
    },
  },
  {
    id: 'a1-line-2pts', grade: 'alg1', strand: 'Functions', title: 'Line through two points', sample: '(0, 1) and (2, 5)',
    gen: (r) => {
      const m = nz(r, -4, 4);
      const b = int(r, -6, 6);
      const x1 = int(r, -3, 2);
      const x2 = x1 + int(r, 1, 3);
      const right = lineEq(m, b);
      return { text: 'Which line goes through both points?', big: `(${show(x1)}, ${show(m * x1 + b)}) and (${show(x2)}, ${show(m * x2 + b)})`, answer: choice(r, right, [lineEq(-m, b), lineEq(m, -b || 1), lineEq(b || 2, m)]), steps: [`Slope = (${show(m * x2 + b)} − ${showP(m * x1 + b)}) ÷ (${show(x2)} − ${showP(x1)}) = ${show(m)}.`, `Put one point in to find b = ${show(b)}.`, right] };
    },
  },
  {
    id: 'a1-graph', grade: 'alg1', strand: 'Functions', title: 'Read a line from a graph', sample: 'slope from the grid',
    gen: (r) => {
      const m = nz(r, -3, 3);
      const b = int(r, -4, 4);
      // x = -1, 0, 1 keeps at least two dots on the grid for every slope and intercept here.
      const pts = [-1, 0, 1].map((x) => ({ x, y: m * x + b })).filter((p) => Math.abs(p.y) <= 5);
      const right = lineEq(m, b);
      return { text: 'The dots are on one line. Which equation fits?', visual: { kind: 'grid', points: pts.map((p) => ({ ...p, label: '•' })), size: 5, centered: true }, answer: choice(r, right, [lineEq(-m, b), lineEq(m, b + 1), lineEq(m * 2, b)]), steps: ['Count rise over run between two dots for the slope.', 'Where the line crosses the y-axis is b.', right] };
    },
  },
  {
    id: 'a1-system', grade: 'alg1', strand: 'Equations', title: 'Systems by elimination', sample: '2x + 3y = 12',
    gen: (r) => {
      const [x, y] = [int(r, -5, 6), int(r, -5, 6)];
      const [a, b] = [int(r, 1, 4), nz(r, -4, 4)];
      const c = nz(r, -4, 4);
      let d = int(r, 1, 4);
      // One step up in d makes the system solvable (the determinant becomes a, never 0).
      if (a * d - b * c === 0) d++;
      return { text: 'Solve. Type x,y.', big: `${term(a)}${plus(b, 'y')} = ${show(a * x + b * y)}\n${term(c)}${plus(d, 'y')} = ${show(c * x + d * y)}`, answer: { kind: 'pair', a: x, b: y, keys: ['-'] }, steps: ['Multiply one or both equations so x or y cancels when you add them.', `Solve for one letter, then put it back in: (${show(x)}, ${show(y)})`] };
    },
  },
  {
    id: 'a1-poly-add', grade: 'alg1', strand: 'Expressions', title: 'Add and subtract polynomials', sample: '(3x² + 2x) + (x² − 5x)',
    gen: (r) => {
      const [a, b, c, d, e, f] = [int(r, 1, 6), nz(r, -9, 9), int(r, -9, 9), int(r, 1, 6), nz(r, -9, 9), int(r, -9, 9)];
      const minus = r() < 0.5;
      const s = minus ? -1 : 1;
      const [A, B, C] = [a + s * d, b + s * e, c + s * f];
      const fmt = (p: number, q: number, k: number): string => `${p === 0 ? '' : term(p, 'x²')}${p === 0 ? (q === 0 ? '' : term(q)) : plus(q, 'x')}${p === 0 && q === 0 ? show(k) : plus(k)}`.trim() || '0';
      const right = fmt(A, B, C);
      return { text: 'Simplify.', big: `(${fmt(a, b, c)}) ${minus ? '−' : '+'} (${fmt(d, e, f)})`, answer: choice(r, right, [fmt(a + d, b + e, c + f) === right ? fmt(a - d, b - e, c - f) : fmt(a + d, b + e, c + f), fmt(A, B, -C || 1), fmt(A + 1, B, C)]), steps: [minus ? 'Subtracting: flip every sign in the second bracket.' : 'Add the matching terms.', `x²: ${show(A)}, x: ${show(B)}, number: ${show(C)}.`, right] };
    },
  },
  {
    id: 'a1-foil', grade: 'alg1', strand: 'Expressions', title: 'Multiply binomials', sample: '(x + 3)(x − 5)',
    gen: (r) => {
      const [p, q] = [nz(r, -9, 9), nz(r, -9, 9)];
      const right = `x²${plus(p + q, 'x')}${plus(p * q)}`;
      return { text: 'Multiply.', big: `(x${plus(p)})(x${plus(q)})`, answer: choice(r, right, [`x²${plus(p * q, 'x')}${plus(p + q)}`, `x²${plus(p + q, 'x')}${plus(-p * q)}`, `x²${plus(p * q)}`]), steps: [`First x·x = x². Outer + inner: ${term(q)}${plus(p, 'x')} = ${p + q === 0 ? '0' : term(p + q)}. Last: ${show(p)} × ${showP(q)} = ${show(p * q)}.`, right] };
    },
  },
  {
    id: 'a1-factor', grade: 'alg1', strand: 'Expressions', title: 'Factor quadratics', sample: 'x² + 5x + 6',
    gen: (r) => {
      const [p, q] = [nz(r, -9, 9), nz(r, -9, 9)];
      // Always the smaller number first, so the same two factors can never show up twice in another order.
      const pair = (u: number, v: number): string => `(x${plus(Math.min(u, v))})(x${plus(Math.max(u, v))})`;
      const right = pair(p, q);
      // (x − a)(x + a) flipped is the same answer, so it can't be a wrong choice.
      const flipped = p === -q ? pair(Math.min(p, q) - 1, Math.max(p, q) + 1) : pair(-p, -q);
      const wrong = [flipped, pair(p * q, 1), pair(p + q || 2, 1), pair(p + 1 || 2, q + 1 || 2), pair(-p, q)].filter((w) => w !== right);
      return { text: 'Factor.', big: `x²${plus(p + q, 'x')}${plus(p * q)}`, answer: choice(r, right, wrong), steps: [`Find two numbers that multiply to ${show(p * q)} and add to ${show(p + q)}: ${show(p)} and ${show(q)}.`, right] };
    },
  },
  {
    id: 'a1-quad-solve', grade: 'alg1', strand: 'Equations', title: 'Solve quadratics by factoring', sample: 'x² − x − 6 = 0',
    gen: (r) => {
      let [p, q] = [nz(r, -9, 9), nz(r, -9, 9)];
      if (p === q) q = p === 9 ? -9 : p + 1;
      const [lo, hi] = [Math.min(-p, -q), Math.max(-p, -q)];
      return { text: 'Solve. Type both answers, smaller first, split by a comma (−2,3).', big: `x²${plus(p + q, 'x')}${plus(p * q)} = 0`, answer: { kind: 'pair', a: lo, b: hi, keys: ['-'] }, steps: [`Factor: (x${plus(p)})(x${plus(q)}) = 0.`, `Each bracket can be 0: x = ${show(-p)} or x = ${show(-q)}.`, `${show(lo)}, ${show(hi)}`] };
    },
  },
  {
    id: 'a1-sqrt-solve', grade: 'alg1', strand: 'Equations', title: 'Solve x² = k', sample: 'x² = 49',
    gen: (r) => {
      const n = int(r, 1, 15);
      const c = int(r, 0, 20);
      return { text: 'Solve. Type both answers, smaller first, split by a comma.', big: c ? `x² + ${c} = ${n * n + c}` : `x² = ${n * n}`, answer: { kind: 'pair', a: -n, b: n, keys: ['-'] }, steps: [c ? `Take ${c} from both sides: x² = ${n * n}.` : `x² = ${n * n}.`, `x = −${n} or x = ${n}`] };
    },
  },
  {
    id: 'a1-arith-seq', grade: 'alg1', strand: 'Patterns', title: 'Arithmetic sequences', sample: 'the 20th term',
    gen: (r) => {
      const a = int(r, -10, 20);
      const d = nz(r, -6, 9);
      const n = int(r, 8, 30);
      const seq = [0, 1, 2, 3].map((i) => a + i * d);
      return signed(a + (n - 1) * d, [`Start at ${show(a)}, ${d < 0 ? `take away ${-d}` : `add ${d}`} each time.`, `Term ${n} = ${show(a)} + (${n} − 1) × ${showP(d)} = ${show(a + (n - 1) * d)}`], `What is term number ${n}?`, `${seq.map(show).join(', ')}, …`);
    },
  },
  {
    id: 'a1-exp-growth', grade: 'alg1', strand: 'Functions', title: 'Exponential growth', sample: 'doubles each week',
    gen: (r) => {
      const start = pick(r, [2, 3, 5, 10, 25, 50]);
      const k = pick(r, [2, 3]);
      const t = int(r, 2, 5);
      return { text: `A patch of glowing moss starts at ${start} spots and ${k === 2 ? 'doubles' : 'triples'} every day. How many spots after ${t} days?`, answer: { kind: 'num', value: start * k ** t }, steps: [`${start} × ${k}^${t}`, `${start} × ${k ** t} = ${start * k ** t}`] };
    },
  },
  {
    id: 'a1-abs-eq', grade: 'alg1', strand: 'Equations', title: 'Absolute value equations', sample: '|x − 3| = 5',
    gen: (r) => {
      const c = int(r, -8, 8);
      const k = int(r, 1, 10);
      const [lo, hi] = [c - k, c + k];
      return { text: 'Solve. Type both answers, smaller first, split by a comma.', big: `|x${plus(-c)}| = ${k}`, answer: { kind: 'pair', a: lo, b: hi, keys: ['-'] }, steps: [`x${plus(-c)} = ${k} or x${plus(-c)} = −${k}.`, `x = ${show(hi)} or x = ${show(lo)}`] };
    },
  },
  {
    id: 'a1-domain', grade: 'alg1', strand: 'Functions', title: 'Is it a function?', sample: 'one output each',
    gen: (r) => {
      const xs = [1, 2, 3, 4];
      const ys = xs.map(() => int(r, -5, 9));
      const isFn = r() < 0.5;
      const pairs = xs.map((x, i) => [x, ys[i]]);
      if (!isFn) {
        const j = int(r, 0, 2);
        pairs[3] = [pairs[j][0], ys[3] === pairs[j][1] ? ys[3] + 1 : ys[3]];
      }
      return { text: 'Is this set of (x, y) pairs a function?', big: pairs.map(([x, y]) => `(${show(x)}, ${show(y)})`).join('  '), answer: choice(r, isFn ? 'Yes' : 'No', ['Yes', 'No']), steps: ['A function gives each x only one y.', isFn ? 'Every x is different, so yes.' : 'One x has two different y values, so no.'] };
    },
  },
];
