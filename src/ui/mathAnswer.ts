// The answer area for a math problem: a number pad (with −, point, fraction bar or comma keys
// only when the problem needs them) or a few big choice buttons. Physical keys work too.

import type { Problem } from '../game/mathSkills/types';
import { checkTyped } from '../game/mathSkills/num';
import { h, svg } from './dom';
import { visualSvg } from './mathVisual';
import { tapPad } from './drillParts';
import { sfx } from './sound';

/** The question: words, the big math line, and its picture. */
export function problemCard(p: Problem, cls = ''): HTMLElement {
  return h(
    'div',
    { class: `mp-card ${cls}` },
    h('p', { class: 'mp-text' }, p.text),
    p.big ? h('div', { class: 'mp-big' }, ...p.big.split('\n').map((line) => h('div', {}, line))) : null,
    p.visual ? svg(visualSvg(p.visual), 'mp-visual') : null,
  );
}

const MAX_LEN = 14;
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
    else if (/^\d$/.test(k) && typed.length < MAX_LEN) typed += k;
    else if (extras.includes(k) && typed.length < MAX_LEN) {
      // A minus only starts a number; one point and one bar per number; one comma.
      const last = typed.split(',').pop() ?? '';
      if (k === '-' && last !== '') return false;
      if (k === '.' && (last.includes('.') || last.includes('/'))) return false;
      if (k === '/' && (last === '' || last === '-' || last.includes('/') || last.includes('.'))) return false;
      if (k === ',' && (typed.includes(',') || last === '' || last === '-')) return false;
      typed += k;
    } else return false;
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
  if (extras.length) rows.splice(3, 0, extras.map((k) => ({ k, label: labels[k], cls: 'tp-extra', aria: names[k] })));
  const pad = tapPad(rows, (k) => void press(k), `number-pad math-pad${extras.length ? ' has-extras' : ''}`);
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
