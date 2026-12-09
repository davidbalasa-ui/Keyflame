// The sky strip over the Math Facts pad: the Meteor Defense night sky, one strip tall. The kid's
// dragon flies across it as the round goes on, breathes a puff on every right answer and gives a
// small shrug on a miss (no shame: it just tries again). Motion is transform and opacity only.

import { activeDragon } from '../game/progress';
import { dragonSvg, stageFor } from '../game/dragons';
import type { Profile } from '../save/store';
import { h, replay, svg } from './dom';

const GOAL = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3 L24.6 14.2 L36.6 15.2 L27.4 23 L30.3 34.8 L20 28.4 L9.7 34.8 L12.6 23 L3.4 15.2 L15.4 14.2 Z" fill="#ffd43b" stroke="#fff3bf" stroke-width="2" stroke-linejoin="round"/></svg>`;

export interface FactsSky {
  el: HTMLElement;
  /** A right answer: `done` of `total` questions are finished now. */
  right(done: number): void;
  miss(): void;
}

export function factsSky(p: Profile, total: number): FactsSky {
  const d = activeDragon(p);
  const reduced = p.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const art = svg(d ? dragonSvg(d.tribe, d.palette, stageFor(d.xp), '', d.skin, d.marking, d.stars) : dragonSvg('emberback', 0, 'young', ''), 'fs-dragon-art');
  const puff = h('span', { class: 'fs-puff' });
  const dragon = h('div', { class: 'fs-dragon' }, art, puff);
  const fly = h('div', { class: 'fs-fly' }, dragon);
  const goal = svg(GOAL, 'fs-goal');
  const el = h('div', { class: `md-sky fs-sky${reduced ? ' still' : ''}`, 'aria-hidden': 'true' }, h('div', { class: 'md-stars' }), h('div', { class: 'md-ground' }), goal, fly);
  const place = (done: number): void => {
    fly.style.transform = `translateX(${Math.round((Math.min(done, total) / total) * 100)}%)`;
  };
  place(0);
  return {
    el,
    right(done) {
      replay(puff, 'go');
      place(done);
      if (done >= total) replay(goal, 'reached');
    },
    miss() {
      replay(dragon, 'shrug');
    },
  };
}
