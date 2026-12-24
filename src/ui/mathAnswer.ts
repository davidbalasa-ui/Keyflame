// The answer area for a math problem: a number pad (with −, point, fraction bar or comma keys
// only when the problem needs them) or a few big choice buttons. Physical keys work too.

import type { Problem } from '../game/mathSkills/types';
import { checkTyped, padAccepts } from '../game/mathSkills/num';
import { button, h, svg } from './dom';
import { visualSvg } from './mathVisual';
import { tapPad } from './drillParts';
import { sfx } from './sound';

/** The question: words, the big math line, and its picture. */
export function problemCard(p: Problem, cls = ''): HTMLElement {
  return h(
    'div',
    { class: `mp-card ${cls}`, tabindex: '0', role: 'group', 'aria-label': 'Question' },
    h('p', { class: 'mp-text' }, p.text),
    p.big ? h('div', { class: 'mp-big' }, ...p.big.split('\n').map((line) => h('div', {}, line))) : null,
    p.visual ? svg(visualSvg(p.visual), `mp-visual mv-${p.visual.kind}`) : null,
  );
}

/** How far a question may grow or shrink from its base size to fill its card. */
const FIT_MIN = 0.62;
const FIT_MAX = 2.1;
/** Big letters may poke this many px out of their line box; nothing is cut off. */
const SLACK = 5;
const watched = new WeakSet<HTMLElement>();

/**
 * Makes the question as big as its card allows, so a kid never scrolls to see it: words, the math
 * line and the picture grow or shrink together (--q). The math line stays on one row unless it
 * would get too small to read. Runs again by itself when the card changes size (the keypad opens,
 * the phone turns); call it after the card's content changes (a new problem, a hint, a note).
 */
export function fitCard(host: HTMLElement): void {
  // Not on the page yet (the first problem is drawn before the screen is added): fit once it is.
  if (!host.isConnected) return void requestAnimationFrame(() => host.isConnected && fitCard(host));
  if (!watched.has(host)) {
    watched.add(host);
    new ResizeObserver(() => host.isConnected && fitCard(host)).observe(host);
  }
  const card = host.querySelector<HTMLElement>('.mp-card');
  if (!card) return;
  const fits = (q: number): boolean => {
    card.style.setProperty('--q', q.toFixed(3));
    return host.scrollHeight <= host.clientHeight + 1 && card.scrollHeight <= card.clientHeight + SLACK && card.scrollWidth <= card.clientWidth + 1;
  };
  const big = card.querySelector<HTMLElement>('.mp-big');
  const pad = getComputedStyle(host);
  const room = host.clientWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight) - 8;
  /** Sizes the card in one layout and returns the size it reached. */
  const size = (side: boolean): number => {
    card.classList.toggle('side', side);
    // The math line stops growing at its room's width; the words and picture may still grow past it.
    card.classList.remove('wrap');
    card.style.removeProperty('--qb');
    if (big) {
      card.style.setProperty('--q', '1');
      const widest = Math.max(...Array.from(big.children, (line) => {
        const r = document.createRange();
        r.selectNodeContents(line);
        return r.getBoundingClientRect().width;
      }));
      const cap = (side ? room / 2 - 8 : room) / Math.max(1, widest);
      if (cap < 0.85) card.classList.add('wrap');
      else card.style.setProperty('--qb', cap.toFixed(3));
    }
    let lo = FIT_MIN;
    let hi = FIT_MAX;
    if (fits(hi)) return hi;
    for (let i = 0; i < 7; i++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) lo = mid;
      else hi = mid;
    }
    return fits(lo) ? lo : 0;
  };
  // Little height (a small phone, or one on its side): the picture may stand beside the words.
  const q = size(false);
  if (q < 1 && card.querySelector('.mp-visual') && size(true) <= q) size(false);
  card.scrollTop = 0;
}

/**
 * The keypad stays out of the way until the kid is ready: an Answer button sits at the bottom, and
 * a tap brings the pad up (a tap on the question puts it away again). Choices show straight away,
 * and a real keyboard always works.
 */
export function padDock(host: HTMLElement): { show: (area: AnswerArea) => void; open: () => void; panel: (el: HTMLElement) => void } {
  let area: AnswerArea | null = null;
  const set = (el: HTMLElement, shut: boolean): void => {
    host.classList.toggle('shut', shut);
    host.replaceChildren(el);
  };
  const open = (): void => {
    if (area) set(area.pad, false);
  };
  const answerBtn = button('✏️ Answer', () => {
    sfx.click();
    open();
    // The focus goes with the pad, so Enter and Space are not left on a button that is gone.
    area?.pad.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  }, 'btn mp-answer-btn');
  let listening = false;
  const show = (a: AnswerArea): void => {
    area = a;
    if (!a.display) return set(a.pad, false);
    set(answerBtn, true);
    if (listening) return;
    listening = true;
    document.addEventListener('click', onTap);
  };
  const onTap = (e: MouseEvent): void => {
    if (!host.isConnected) return document.removeEventListener('click', onTap);
    const t = e.target as HTMLElement;
    if (!area?.display || t.closest('button')) return;
    if (host.classList.contains('shut')) {
      if (t.closest('.mp-typed')) open();
    } else if (host.contains(area.pad) && t.closest('.mp-host') && !t.closest('.mp-typed')) set(answerBtn, true);
  };
  return { show, open, panel: (el) => set(el, false) };
}

const pretty = (t: string): string => t.replace(/-/g, '−').replace(/,/g, ', ');

export interface AnswerArea {
  /** Where the typed answer shows (empty for choices). */
  display: HTMLElement | null;
  pad: HTMLElement;
  /** A physical key press; returns true when it was used. */
  key(k: string): boolean;
  /** Stops input while feedback shows. */
  lock(on: boolean): void;
  clear(): void;
}

export function answerArea(p: Problem, onAnswer: (right: boolean, given: string) => void): AnswerArea {
  const a = p.answer;
  let locked = false;
  if (a.kind === 'choice') {
    const buttons = a.options.map((o, i) => {
      const b = h('button', { type: 'button', class: 'mp-choice' }, h('span', { class: 'mp-choice-n', 'aria-hidden': 'true' }, String(i + 1)), h('span', {}, o));
      b.addEventListener('click', () => pickChoice(i));
      return b;
    });
    const pickChoice = (i: number): void => {
      if (locked) return;
      sfx.key();
      buttons[i].classList.add(i === a.correct ? 'right' : 'wrong');
      onAnswer(i === a.correct, a.options[i]);
    };
    return {
      display: null,
      pad: h('div', { class: `mp-choices n${a.options.length}${a.options.some((o) => o.length > 14) ? ' long' : ''}` }, ...buttons),
      key: (k) => {
        const n = Number(k);
        if (Number.isInteger(n) && n >= 1 && n <= buttons.length) {
          pickChoice(n - 1);
          return true;
        }
        return false;
      },
      lock: (on) => {
        locked = on;
        for (const b of buttons) b.disabled = on;
      },
      clear: () => buttons.forEach((b) => b.classList.remove('right', 'wrong')),
    };
  }
  let typed = '';
  const display = h('div', { class: 'mp-typed empty', 'aria-live': 'polite' }, '?');
  const extras: string[] = [...(a.keys ?? [])];
  if (a.kind === 'pair') extras.push(',');
  const draw = (): void => {
    display.textContent = typed ? pretty(typed) : '?';
    display.classList.toggle('empty', !typed);
  };
  const submit = (): void => {
    if (!typed || locked) return;
    onAnswer(checkTyped(a, typed), typed);
  };
  const press = (k: string): boolean => {
    if (locked) return false;
    if (k === 'enter') submit();
    else if (k === 'back') typed = typed.slice(0, -1);
    else if (padAccepts(extras, typed, k)) typed += k;
    else return false;
    if (k !== 'enter') sfx.key();
    draw();
    return true;
  };
  const labels: Record<string, string> = { '-': '−', '.': '.', '/': 'a/b', ',': ',' };
  const names: Record<string, string> = { '-': 'Minus', '.': 'Point', '/': 'Fraction bar', ',': 'Comma' };
  const n = (k: string) => ({ k });
  const rows = [
    [n('1'), n('2'), n('3')],
    [n('4'), n('5'), n('6')],
    [n('7'), n('8'), n('9')],
    [{ k: 'back', label: '⌫', cls: 'tp-back', aria: 'Delete' }, n('0'), { k: 'enter', label: '✓', cls: 'tp-enter', aria: 'Check' }],
  ];
  const extraKeys = extras.map((k) => ({ k, label: labels[k], cls: 'tp-extra', aria: names[k] }));
  // One extra key (a/b, point, minus or comma) sits beside 0, so the pad keeps four rows and the
  // question keeps its room on a phone. Two or more get a row of their own.
  if (extraKeys.length === 1) rows[3].splice(2, 0, extraKeys[0]);
  else if (extraKeys.length) rows.splice(3, 0, extraKeys);
  const pad = tapPad(rows, (k) => void press(k), `number-pad math-pad${extraKeys.length > 1 ? ' has-extras' : extraKeys.length ? ' has-extra' : ''}`);
  return {
    display,
    pad,
    key: (k) => press(k),
    lock: (on) => {
      locked = on;
    },
    clear: () => {
      typed = '';
      draw();
    },
  };
}

/** Maps a keyboard event to a pad key name, or null. */
export function padKey(e: KeyboardEvent): string | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  if (e.key === 'Enter') return 'enter';
  if (e.key === 'Backspace') return 'back';
  if (/^[\d\-./,]$/.test(e.key)) return e.key;
  return null;
}
