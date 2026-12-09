// The answer area for a math problem: a number pad (with −, point, fraction bar or comma keys
// only when the problem needs them) or a few big choice buttons. Physical keys work too.

import type { Problem } from '../game/mathSkills/types';
import { checkTyped, padAccepts } from '../game/mathSkills/num';
import { h, svg } from './dom';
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

/**
 * Keeps the whole question in view on a small screen. In practice the hint and the answer box
 * always show; the question (words and picture) takes the room that is left. When that is too
 * little, the picture shrinks until it fits. It never shrinks past what a kid can still read
 * (graphs and grids have small numbers): then the question scrolls inside its card instead.
 * Call it after the card's content changes (a new problem, a hint, a note under the answer).
 */
export function fitCard(host: HTMLElement): void {
  // Not on the page yet (the first problem is drawn before the screen is added): fit once it is.
  if (!host.isConnected) return void requestAnimationFrame(() => host.isConnected && fitCard(host));
  const card = host.querySelector<HTMLElement>('.mp-card');
  const v = card?.querySelector<HTMLElement>(':scope > .mp-visual');
  if (!card || !v) return;
  v.style.maxHeight = '';
  const over = Math.max(host.scrollHeight - host.clientHeight, card.scrollHeight - card.clientHeight);
  const least = /mv-(bars|grid)\b/.test(v.className) ? 140 : /mv-(clock|numberLine)\b/.test(v.className) ? 96 : 120;
  if (over > 0) v.style.maxHeight = `${Math.max(least, Math.floor(v.getBoundingClientRect().height - over))}px`;
  card.scrollTop = 0;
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
