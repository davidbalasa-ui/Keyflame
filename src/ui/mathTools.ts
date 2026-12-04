// Hands-on tools for grades 2 to 5: a number line to jump along and base-ten blocks to build and
// break apart. Scratch space only: nothing here is checked or scored. Taps only (no dragging), and
// every control is a real button, so keyboards and switch users can use them too.

import { button, h } from './dom';

type Tab = 'line' | 'blocks';

/** The number line: a start, jumps of ±1 / ±10, and arcs for the last few jumps. */
function numberLine(): HTMLElement {
  let max = 20;
  let at = 0;
  const jumps: Array<[number, number]> = [];
  const pic = h('div', { class: 'mt-line-pic' });
  const said = h('p', { class: 'mt-said', 'aria-live': 'polite' });
  const draw = (): void => {
    const w = 320;
    const pad = 14;
    const x = (n: number): number => pad + ((w - 2 * pad) * n) / max;
    const ticks: string[] = [];
    const step = max <= 20 ? 1 : 10;
    for (let n = 0; n <= max; n += step) {
      const big = n % (max <= 20 ? 5 : 50) === 0;
      ticks.push(`<line x1="${x(n)}" y1="${big ? 52 : 56}" x2="${x(n)}" y2="66" stroke="#a5d8d0" stroke-width="${big ? 2 : 1}"/>`);
      if (big) ticks.push(`<text x="${x(n)}" y="80" text-anchor="middle" font-size="11" fill="#e6fcf5">${n}</text>`);
    }
    const arcs = jumps.slice(-4).map(([a, b]) => {
      const mx = (x(a) + x(b)) / 2;
      const hgt = Math.min(40, 10 + Math.abs(x(b) - x(a)) / 3);
      return `<path d="M${x(a)} 60 Q${mx} ${60 - hgt} ${x(b)} 60" fill="none" stroke="#ffd43b" stroke-width="2"/><text x="${mx}" y="${56 - hgt}" text-anchor="middle" font-size="11" fill="#ffd43b">${b > a ? '+' : '−'}${Math.abs(b - a)}</text>`;
    });
    pic.innerHTML = `<svg viewBox="0 0 ${w} 90" role="img" aria-label="Number line from 0 to ${max}, marker at ${at}"><line x1="${pad}" y1="60" x2="${w - pad}" y2="60" stroke="#e6fcf5" stroke-width="2"/>${ticks.join('')}${arcs.join('')}<circle cx="${x(at)}" cy="60" r="7" fill="#ff922b" stroke="#fff" stroke-width="2"/></svg>`;
    said.textContent = `At ${at}`;
  };
  const jump = (d: number): void => {
    const to = Math.max(0, Math.min(max, at + d));
    if (to === at) return;
    jumps.push([at, to]);
    at = to;
    draw();
  };
  const startAt = h('input', { type: 'text', inputmode: 'numeric', class: 'label-input mt-start', maxlength: 3, 'aria-label': 'Start at', placeholder: '0', autocomplete: 'off' }) as HTMLInputElement;
  startAt.addEventListener('change', () => {
    const n = Math.max(0, Math.min(max, Number(startAt.value.replace(/\D/g, '')) || 0));
    at = n;
    jumps.length = 0;
    draw();
  });
  const range = (m: number, label: string): HTMLElement =>
    button(label, () => {
      max = m;
      at = Math.min(at, max);
      jumps.length = 0;
      range20.classList.toggle('on', m === 20);
      range100.classList.toggle('on', m === 100);
      draw();
    }, `seg-btn${m === max ? ' on' : ''}`, { 'aria-label': `Line to ${m}` });
  const range20 = range(20, '0–20');
  const range100 = range(100, '0–100');
  draw();
  return h(
    'div',
    { class: 'mt-line' },
    h('div', { class: 'mt-row' }, h('div', { class: 'seg small' }, range20, range100), h('label', { class: 'mt-label' }, 'Start ', startAt)),
    pic,
    said,
    h(
      'div',
      { class: 'mt-row mt-jumps' },
      button('−10', () => jump(-10), 'btn ghost small', { 'aria-label': 'Jump back 10' }),
      button('−1', () => jump(-1), 'btn ghost small', { 'aria-label': 'Jump back 1' }),
      button('+1', () => jump(1), 'btn ghost small', { 'aria-label': 'Jump on 1' }),
      button('+10', () => jump(10), 'btn ghost small', { 'aria-label': 'Jump on 10' }),
      button('Clear', () => ((at = 0), (jumps.length = 0), (startAt.value = ''), draw()), 'btn ghost small'),
    ),
  );
}

/** Base-ten blocks: add hundreds, tens and ones; break a ten into ones or trade ten ones for a ten. */
function blocks(): HTMLElement {
  const n = { h: 0, t: 0, o: 0 };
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
    tradeBtn.disabled = n.o < 10;
  };
  const add = (k: 'h' | 't' | 'o', d: number): void => {
    n[k] = Math.max(0, Math.min(k === 'o' ? 29 : 9, n[k] + d));
    draw();
  };
  const breakBtn = button('Break a ten', () => (n.t > 0 && ((n.t -= 1), (n.o += 10)), draw()), 'btn ghost small') as HTMLButtonElement;
  const tradeBtn = button('10 ones → a ten', () => (n.o >= 10 && n.t < 9 && ((n.o -= 10), (n.t += 1)), draw()), 'btn ghost small') as HTMLButtonElement;
  const row = (k: 'h' | 't' | 'o', label: string): HTMLElement =>
    h('div', { class: 'mt-row' }, h('span', { class: 'mt-kind' }, label), button('−', () => add(k, -1), 'btn ghost small', { 'aria-label': `Take away a ${label.toLowerCase().replace(/s$/, '')}` }), button('+', () => add(k, 1), 'btn ghost small', { 'aria-label': `Add a ${label.toLowerCase().replace(/s$/, '')}` }));
  const el = h('div', { class: 'mt-blocks' }, pic, said, row('h', 'Hundreds'), row('t', 'Tens'), row('o', 'Ones'), h('div', { class: 'mt-row' }, breakBtn, tradeBtn, button('Clear', () => ((n.h = n.t = n.o = 0), draw()), 'btn ghost small')));
  draw();
  return el;
}

/** The tools panel: a tab for each tool. Opening it never changes the question or the score. */
export function mathToolsPanel(): HTMLElement {
  let tab: Tab = 'line';
  const host = h('div', { class: 'mt-host' });
  const line = numberLine();
  const blk = blocks();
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
  return h('div', { class: 'mt-panel', role: 'region', 'aria-label': 'Hands-on tools' }, h('div', { class: 'seg small mt-tabs' }, tLine, tBlocks), host, h('p', { class: 'fine mt-note' }, 'Just for thinking. Nothing here is marked.'));
}
