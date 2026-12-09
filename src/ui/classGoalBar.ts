// The whole-class goal for the week, on a rider's device: one shared bar (never a per-kid
// number, no ranking, no clock) and one dragon cheer the first time the rider opens the game
// after the class got there.

import { dragonSvg, eggSvg, stageFor } from '../game/dragons';
import { activeDragon } from '../game/progress';
import { cheerKey, shouldCheer, weekGoalProgress, type WeekGoalState } from '../game/classGoal';
import { classWeekGoal, classWeekTotal } from '../net/classApi';
import type { Profile } from '../save/store';
import { riderSeat } from './classTrack';
import { button, h, svg } from './dom';
import { sfx } from './sound';

const CHEER_STORE = 'keyflame-class-cheer';
const num = (n: number): string => n.toLocaleString('en-US');
const us = (p: Profile): string => (p.wingKind === 'family' ? 'Our family' : 'Our class');

function cheered(p: Profile): string | null {
  try {
    return (JSON.parse(localStorage.getItem(CHEER_STORE) ?? '{}') as Record<string, string>)[p.id] ?? null;
  } catch {
    return null;
  }
}

function markCheered(p: Profile, key: string): void {
  try {
    const all = JSON.parse(localStorage.getItem(CHEER_STORE) ?? '{}') as Record<string, string>;
    localStorage.setItem(CHEER_STORE, JSON.stringify({ ...all, [p.id]: key }));
  } catch {
    // Private browsing: the cheer may show again next visit.
  }
}

let cheering = false;

/** The dragon cheer, once per wing, week and goal. Waits for a quiet screen: never over typing or another pop-up. */
export function cheerClassGoal(p: Profile, code: string, s: WeekGoalState): void {
  if (cheering || !s.goal || !shouldCheer(code, s, cheered(p))) return;
  if (document.querySelector('.modal-backdrop, .picker-backdrop, .type-text, .bigscreen')) return;
  cheering = true;
  markCheered(p, cheerKey(code, s));
  const d = activeDragon(p);
  const before = document.activeElement as HTMLElement | null;
  const close = (): void => {
    cheering = false;
    box.remove();
    if (before?.isConnected) before.focus();
  };
  const ok = button('Hooray!', () => (sfx.click(), close()), 'btn cg-ok');
  const box = h(
    'div',
    { class: 'modal-backdrop class-cheer', onkeydown: ((e: KeyboardEvent) => e.key === 'Escape' && close()) as EventListener },
    h(
      'div',
      { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'class-cheer-title' },
      d ? svg(dragonSvg(d.tribe, d.palette, stageFor(d.xp), '', d.skin, d.marking ?? 0, d.stars ?? 0), 'cg-dragon') : svg(eggSvg(p.nest?.tribe ?? 'emberback', 0, p.nest?.seed ?? 1), 'cg-dragon cg-egg'),
      h('h2', { id: 'class-cheer-title' }, `🎉 ${us(p)} did it!`),
      h('p', { class: 'cg-cheer-line' }, `${num(s.goal)} problems solved together this week.`),
      h('div', { class: 'row' }, ok),
    ),
  );
  document.body.append(box);
  sfx.cheer();
  sfx.fanfare();
  ok.focus();
}

function bar(p: Profile, s: WeekGoalState & { goal: number }): HTMLElement[] {
  const { part, reached } = weekGoalProgress(s);
  const fill = h('span', { class: 'cg-fill' });
  fill.style.transform = `scaleX(${part.toFixed(3)})`;
  return [
    h('p', { class: 'cg-title' }, `🐉 ${us(p)} this week`),
    h('div', { class: `cg-bar${reached ? ' full' : ''}`, role: 'progressbar', 'aria-label': `${us(p)} goal this week`, 'aria-valuemin': 0, 'aria-valuemax': s.goal, 'aria-valuenow': Math.min(s.solved, s.goal), 'aria-valuetext': `${num(s.solved)} of ${num(s.goal)} solved` }, fill),
    h('p', { class: 'cg-count' }, reached ? '🎉 Goal reached! ' : '', h('strong', {}, num(s.solved)), reached ? ' solved' : ` of ${num(s.goal)} solved`),
  ];
}

/**
 * The shared bar for this rider's wing. Empty (and hidden) with no wing, no goal or no Wi-Fi.
 * `plain` keeps the older one-line "Our class solved N this week" when the teacher set no goal.
 */
export function classGoalBar(p: Profile, opts: { plain?: boolean } = {}): HTMLElement {
  const el = h('div', { class: 'class-goal', hidden: true });
  const seat = riderSeat(p);
  if (!seat) return el;
  const line = (n: number | null): void => {
    if (!opts.plain || !n) return;
    el.replaceChildren(h('p', { class: 'class-week' }, `🐉 ${us(p)} solved ${num(n)} this week`));
    el.hidden = false;
  };
  classWeekGoal(seat).then(
    (s) => {
      if (!s) return;
      if (!s.goal) return line(s.solved);
      el.replaceChildren(...bar(p, s as WeekGoalState & { goal: number }));
      el.hidden = false;
      cheerClassGoal(p, seat.code, s);
    },
    // A wing server from before class goals: the plain count still shows.
    () => classWeekTotal(seat).then(line, () => undefined),
  );
  return el;
}

/** On opening the game: cheer if the class reached its goal since this rider last looked. Quiet otherwise. */
export function checkClassCheer(p: Profile): void {
  const seat = riderSeat(p);
  if (!seat) return;
  classWeekGoal(seat).then((s) => s && cheerClassGoal(p, seat.code, s), () => undefined);
}
