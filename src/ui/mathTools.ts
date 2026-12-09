// Hands-on tools for grades 2 to 5: a number line to jump along and base-ten blocks to build and
// break apart. Scratch space only: nothing here is checked or scored. Taps only (no dragging), and
// every control is a real button, so keyboards and switch users can use them too.

import { button, h } from './dom';

type Tab = 'line' | 'blocks';

/** The line's length for a number: 20, 100 or 1000. */
const rangeFor = (n: number): number => (n <= 20 ? 20 : n <= 100 ? 100 : 1000);
const RANGES = [20, 100, 1000];

/** The number line: starts at the question's first number, jumps of ±1 / ±10 / ±100, arcs for the last jumps. */
function numberLine(first: number): HTMLElement {
  let max = rangeFor(first);
  let at = first;
  const jumps: Array<[number, number]> = [];
  const pic = h('div', { class: 'mt-line-pic' });
  const said = h('p', { class: 'mt-said', 'aria-live': 'polite' });
  const draw = (): void => {
    const w = 320;
    const pad = 14;
    const x = (n: number): number => pad + ((w - 2 * pad) * n) / max;
    const ticks: string[] = [];
    const step = max / 20;
    const label = max === 20 ? 5 : max === 100 ? 10 : 100;
    for (let n = 0; n <= max; n += step) {
      const big = n % label === 0;
      ticks.push(`<line x1="${x(n)}" y1="${big ? 52 : 56}" x2="${x(n)}" y2="66" stroke="#a5d8d0" stroke-width="${big ? 2 : 1}"/>`);
      if (big && (max !== 1000 || n % 200 === 0)) ticks.push(`<text x="${x(n)}" y="80" text-anchor="middle" font-size="11" fill="#e6fcf5">${n}</text>`);
    }
    const arcs = jumps.slice(-4).map(([a, b]) => {
      const mx = (x(a) + x(b)) / 2;
      const hgt = Math.min(40, 10 + Math.abs(x(b) - x(a)) / 3);
      // Labels only on arcs wide enough to hold one, so small hops never pile up; the line below says where you went.
      const roomy = Math.abs(x(b) - x(a)) >= 24;
      const tag = `<text x="${mx}" y="${56 - hgt}" text-anchor="middle" font-size="11" fill="#ffd43b">${b > a ? '+' : '−'}${Math.abs(b - a)}</text>`;
      return `<path d="M${x(a)} 60 Q${mx} ${60 - hgt} ${x(b)} 60" fill="none" stroke="#ffd43b" stroke-width="2"/>${roomy ? tag : ''}`;
    });
    pic.innerHTML = `<svg viewBox="0 0 ${w} 90" role="img" aria-label="Number line from 0 to ${max}, marker at ${at}"><line x1="${pad}" y1="60" x2="${w - pad}" y2="60" stroke="#e6fcf5" stroke-width="2"/>${ticks.join('')}${arcs.join('')}<circle cx="${x(at)}" cy="60" r="7" fill="#ff922b" stroke="#fff" stroke-width="2"/></svg>`;
    said.textContent = jumps.length ? `${jumps[0][0]} → ${at}` : `At ${at}`;
    for (const [b, m] of rangeBtns) b.classList.toggle('on', m === max);
    hundred.forEach((b) => (b.hidden = max < 1000));
  };
  const jump = (d: number): void => {
    // Jumping past the end makes the line longer (0–20 → 0–100 → 0–1000), never a silent stop.
    if (at + d > max && max < 1000) max = rangeFor(at + d);
    const to = Math.max(0, Math.min(max, at + d));
    if (to === at) return;
    jumps.push([at, to]);
    at = to;
    draw();
  };
  const startAt = h('input', { type: 'text', inputmode: 'numeric', class: 'label-input mt-start', maxlength: 4, 'aria-label': 'Start at', value: String(first), autocomplete: 'off' }) as HTMLInputElement;
  startAt.addEventListener('change', () => {
    const n = Math.max(0, Math.min(1000, Number(startAt.value.replace(/\D/g, '')) || 0));
    max = Math.max(max, rangeFor(n));
    at = n;
    startAt.value = String(n);
    jumps.length = 0;
    draw();
  });
  const rangeBtns: Array<[HTMLElement, number]> = RANGES.map((m) => [
    button(`0–${m}`, () => {
      max = m;
      at = Math.min(at, max);
      jumps.length = 0;
      draw();
    }, 'seg-btn', { 'aria-label': `Line to ${m}` }),
    m,
  ]);
  const hundred = [button('−100', () => jump(-100), 'btn ghost small', { 'aria-label': 'Jump back 100' }), button('+100', () => jump(100), 'btn ghost small', { 'aria-label': 'Jump on 100' })];
  draw();
  return h(
    'div',
    { class: 'mt-line' },
    h('div', { class: 'mt-row' }, h('div', { class: 'seg small' }, ...rangeBtns.map(([b]) => b)), h('label', { class: 'mt-label' }, 'Start ', startAt)),
    pic,
    said,
    h(
      'div',
      { class: 'mt-row mt-jumps' },
      hundred[0],
      button('−10', () => jump(-10), 'btn ghost small', { 'aria-label': 'Jump back 10' }),
      button('−1', () => jump(-1), 'btn ghost small', { 'aria-label': 'Jump back 1' }),
      button('+1', () => jump(1), 'btn ghost small', { 'aria-label': 'Jump on 1' }),
      button('+10', () => jump(10), 'btn ghost small', { 'aria-label': 'Jump on 10' }),
      hundred[1],
      button('↺', () => ((at = Number(startAt.value) || 0), (jumps.length = 0), draw()), 'btn ghost small', { 'aria-label': 'Back to the start' }),
    ),
  );
}

/** Base-ten blocks: add hundreds, tens and ones; break a ten into ones or trade ten ones for a ten. */
function blocks(first: number): HTMLElement {
  const n = { h: Math.floor(first / 100) % 10, t: Math.floor(first / 10) % 10, o: first % 10 };
  const pic = h('div', { class: 'mt-blocks-pic', 'aria-hidden': 'true' });
  const said = h('p', { class: 'mt-said', 'aria-live': 'polite' });
  const draw = (): void => {
    const flat = '<span class="mt-flat"></span>'.repeat(n.h);
    const rod = '<span class="mt-rod"></span>'.repeat(n.t);
    const cube = '<span class="mt-cube"></span>'.repeat(n.o);
    pic.innerHTML = `<div class="mt-col">${flat}</div><div class="mt-col">${rod}</div><div class="mt-col mt-ones">${cube}</div>`;
    const total = n.h * 100 + n.t * 10 + n.o;
    said.textContent = `${n.h} hundred${n.h === 1 ? '' : 's'}, ${n.t} ten${n.t === 1 ? '' : 's'}, ${n.o} one${n.o === 1 ? '' : 's'} = ${total}`;
    breakBtn.disabled = n.t === 0 || n.o > 20;
    tradeBtn.disabled = n.o < 10 || (n.t === 9 && n.h === 9);
  };
  const add = (k: 'h' | 't' | 'o', d: number): void => {
    // A tenth ten becomes a hundred, as kids are taught, instead of the tap doing nothing.
    if (k === 't' && d > 0 && n.t === 9 && n.h < 9) (n.t = 0), (n.h += 1);
    else n[k] = Math.max(0, Math.min(k === 'o' ? 29 : 9, n[k] + d));
    draw();
  };
  const breakBtn = button('Break a ten', () => (n.t > 0 && ((n.t -= 1), (n.o += 10)), draw()), 'btn ghost small') as HTMLButtonElement;
  const tradeBtn = button('10 ones → a ten', () => (n.o >= 10 && (n.t < 9 || n.h < 9) && ((n.o -= 10), add('t', 1)), draw()), 'btn ghost small') as HTMLButtonElement;
  const row = (k: 'h' | 't' | 'o', label: string): HTMLElement =>
    h('div', { class: 'mt-row' }, h('span', { class: 'mt-kind' }, label), button('−', () => add(k, -1), 'btn ghost small', { 'aria-label': `Take away a ${label.toLowerCase().replace(/s$/, '')}` }), button('+', () => add(k, 1), 'btn ghost small', { 'aria-label': `Add a ${label.toLowerCase().replace(/s$/, '')}` }));
  const el = h('div', { class: 'mt-blocks' }, pic, said, row('h', 'Hundreds'), row('t', 'Tens'), row('o', 'Ones'), h('div', { class: 'mt-row' }, breakBtn, tradeBtn, button('↺', () => ((n.h = Math.floor(first / 100) % 10), (n.t = Math.floor(first / 10) % 10), (n.o = first % 10), draw()), 'btn ghost small', { 'aria-label': 'Back to the start' })));
  draw();
  return el;
}

/** The tools panel: a tab for each tool. Opening it never changes the question or the score. */
/** The first whole number in a question ("13 + 4" → 13), so the tools start there. 0 if none fits. */
export function firstNumber(text: string): number {
  const m = text.replace(/,(?=\d{3})/g, '').match(/(?<![\d.\/])\d+(?![\d.\/])/);
  const n = m ? Number(m[0]) : 0;
  return n <= 999 ? n : 0;
}

export function mathToolsPanel(first = 0, answer?: HTMLElement): HTMLElement {
  let tab: Tab = 'line';
  const host = h('div', { class: 'mt-host' });
  const line = numberLine(first);
  const blk = blocks(first);
  const tabBtn = (id: Tab, label: string): HTMLElement => button(label, () => ((tab = id), draw()), 'seg-btn', { 'aria-pressed': 'false' });
  const tLine = tabBtn('line', '📏 Number line');
  const tBlocks = tabBtn('blocks', '🧱 Blocks');
  const draw = (): void => {
    for (const [b, id] of [[tLine, 'line'], [tBlocks, 'blocks']] as const) {
      b.classList.toggle('on', tab === id);
      b.setAttribute('aria-pressed', String(tab === id));
    }
    host.replaceChildren(tab === 'line' ? line : blk);
  };
  draw();
  return h('div', { class: 'mt-panel', role: 'region', 'aria-label': 'Hands-on tools' }, h('div', { class: 'mt-top' }, h('div', { class: 'seg small mt-tabs' }, tLine, tBlocks), answer ?? ''), host);
}
