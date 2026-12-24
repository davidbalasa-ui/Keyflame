// The small i button beside a math question: says in plain words what the question is asking for,
// with a tiny example and how to type the answer. It never works out the question on screen.

import { answerFormats, type AnswerFormat } from '../game/mathClimb';
import { ASKS } from '../game/mathSkills/asks';
import { skillById } from '../game/mathSkills/catalog';
import type { Problem } from '../game/mathSkills/types';
import { button, h } from './dom';
import { sheet } from './picker';
import { sfx } from './sound';

/** How to type an answer that needs more than the number keys. */
export const FORMAT_TIPS: Record<AnswerFormat, string> = {
  frac: 'Fractions: for 1/4 tap 1, then a/b, then 4.',
  decimal: 'Use the . key for numbers like 2.5.',
  negative: 'Use the − key for numbers below zero, like −3.',
  pair: 'Two numbers: tap the , key between them, like 3, 5.',
};

/** True while a sheet (this one, or any picker) or a finish card is over the screen: keys and meteors wait. */
export const covered = (): boolean => !!document.querySelector('.modal-backdrop, .picker-backdrop');

export function infoButton(now: () => { problem: Problem; skillId: string | null }): HTMLButtonElement {
  const b = button(h('span', { 'aria-hidden': 'true' }, 'i'), () => {
    const { problem, skillId } = now();
    const skill = skillById(skillId ?? '');
    const ask = skill && ASKS[skill.id];
    if (!skill || !ask || covered()) return;
    sfx.click();
    sheet(
      h('div', { class: 'ps-title' }, skill.title),
      h('p', { class: 'mi-what' }, ask.what),
      h('p', { class: 'mi-like' }, h('small', {}, 'Like this'), h('strong', {}, ask.like)),
      ...answerFormats(problem).map((f) => h('p', { class: 'mi-tip' }, `💡 ${FORMAT_TIPS[f]}`)),
      b,
    );
    document.querySelector<HTMLElement>('.picker-sheet .ps-close')?.focus({ preventScroll: true });
  }, 'mp-info', { 'aria-label': 'What is this asking?', title: 'What is this asking?' });
  return b;
}
