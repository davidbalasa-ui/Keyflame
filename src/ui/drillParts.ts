// Pieces shared by the Math and Spelling screens: the level grid, the round's dots,
// the big tap pads and the finish card.

import type { TypingRewards } from '../game/progress';
import { activeDragon, keysToHatch } from '../game/progress';
import { dragonSvg, stageFor } from '../game/dragons';
import type { DrillProgress, Profile } from '../save/store';
import { button, h, svg, type Child } from './dom';
import { finishBar } from './finishBar';
import { sfx } from './sound';

/** Questions in one round: short enough for a 7-year-old, about two minutes. */
export const ROUND_SIZE = 10;

export function drillState(p: Profile, mode: 'math' | 'spelling'): DrillProgress {
  return (p[mode] ??= { log: {}, rounds: 0 });
}

export interface LevelTile {
  id: string;
  label: string;
  sample: string;
  seen: number;
  known: number;
}

/** One big Go button for the suggested level, then every level as a tile. */
export function levelGrid(tiles: LevelTile[], suggested: string, onPick: (id: string) => void): HTMLElement {
  const sug = tiles.find((t) => t.id === suggested) ?? tiles[0];
  const go = button(
    h('span', { class: 'drill-go-in' }, h('strong', {}, '▶ Go'), h('small', {}, sug.label)),
    () => (sfx.click(), onPick(sug.id)),
    'btn drill-go',
  );
  const tile = (t: LevelTile): HTMLElement =>
    button(
      h(
        'span',
        { class: 'level-in' },
        h('span', { class: 'level-sample', 'aria-hidden': 'true' }, t.sample),
        h('strong', {}, t.label),
        h('span', { class: 'level-bar', 'aria-hidden': 'true' }, h('span', { style: `width:${Math.round(t.seen * 100)}%` })),
        t.known >= 0.8 ? h('span', { class: 'level-star', 'aria-hidden': 'true' }, '⭐') : null,
      ),
      () => (sfx.click(), onPick(t.id)),
      `level-tile${t.id === sug.id ? ' suggested' : ''}${t.known >= 0.8 ? ' known' : ''}`,
      { 'aria-label': `${t.label}. ${Math.round(t.seen * 100)}% done` },
    );
  return h('div', { class: 'drill-levels' }, go, h('div', { class: 'level-grid' }, ...tiles.map(tile)));
}

/** A row of dots, one per question: gold for right first try, blue for right on the retry. */
export function roundDots(size: number): { el: HTMLElement; mark: (i: number, how: 'first' | 'retry' | 'miss' | 'now') => void } {
  const dots = Array.from({ length: size }, () => h('span', { class: 'rd' }));
  return {
    el: h('div', { class: 'round-dots', 'aria-hidden': 'true' }, ...dots),
    mark: (i, how) => {
      if (dots[i]) dots[i].className = `rd ${how}`;
    },
  };
}

/** A tap pad. Keys fire on pointerdown so fast tapping never drops a key. */
export function tapPad(rows: Array<Array<{ k: string; label?: Child; cls?: string; aria?: string }>>, onKey: (k: string) => void, cls: string): HTMLElement {
  const pad = h('div', { class: `tap-pad ${cls}` });
  for (const row of rows) {
    const r = h('div', { class: 'tp-row' });
    for (const key of row) {
      const b = h('button', { type: 'button', class: `tp-key ${key.cls ?? ''}`, 'aria-label': key.aria ?? key.k }, key.label ?? key.k);
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        b.classList.add('down');
        setTimeout(() => b.classList.remove('down'), 120);
        onKey(key.k);
      });
      // Keyboard and switch users press it with Enter or Space instead.
      b.addEventListener('click', (e) => {
        if ((e as MouseEvent).detail === 0) onKey(key.k);
      });
      r.append(b);
    }
    pad.append(r);
  }
  return pad;
}

export function numberPad(onKey: (k: string) => void): HTMLElement {
  const n = (k: string) => ({ k });
  return tapPad(
    [
      [n('1'), n('2'), n('3')],
      [n('4'), n('5'), n('6')],
      [n('7'), n('8'), n('9')],
      [{ k: 'back', label: '⌫', cls: 'tp-back', aria: 'Delete' }, n('0'), { k: 'enter', label: '✓', cls: 'tp-enter', aria: 'Check' }],
    ],
    onKey,
    'number-pad',
  );
}

export function letterPad(onKey: (k: string) => void): HTMLElement {
  const row = (s: string) => s.split('').map((k) => ({ k }));
  return tapPad(
    [row('qwertyuiop'), row('asdfghjkl'), [...row('zxcvbnm'), { k: 'back', label: '⌫', cls: 'tp-back', aria: 'Delete' }], [{ k: 'enter', label: '✓ Check', cls: 'tp-enter tp-wide', aria: 'Check' }]],
    onKey,
    'letter-pad',
  );
}

/** The finish card: picture cards, then the usual Home / Nest / play-again bar. */
export function drillResult(root: HTMLElement, p: Profile, o: { title: string; firstTry: number; total: number; reward: TypingRewards; again: () => void; levels: () => void }): void {
  const left = keysToHatch(p);
  const card = (icon: string, value: string, label: string, cls = ''): HTMLElement =>
    h('div', { class: `lr-card ${cls}` }, h('span', { class: 'lr-icon', 'aria-hidden': 'true' }, icon), h('strong', {}, value), h('small', {}, label));
  const d = activeDragon(p);
  const cards = [
    card('⭐', `${o.firstTry}/${o.total}`, 'First try'),
    card('🔥', `+${o.reward.embers}`, 'Embers'),
    o.reward.warmthAdded ? card('🥚', `+${o.reward.warmthAdded}`, 'Egg warmth') : null,
    o.reward.eggReady ? card('🐣', 'Ready!', 'Egg can hatch', 'gold') : p.nest && left > 0 ? card('🥚', String(left), 'To hatch') : null,
  ];
  const modal = h(
    'div',
    { class: 'modal-backdrop' },
    h(
      'div',
      { class: 'modal lesson-result drill-result' },
      d ? svg(dragonSvg(d.tribe, d.palette, stageFor(d.xp), '', d.skin, d.marking, d.stars), 'modal-dragon') : null,
      h('h2', {}, o.title),
      h('div', { class: 'lr-cards' }, ...cards),
      finishBar(button('↻ Again', o.again), [button('Levels', o.levels, 'btn ghost small')]),
    ),
  );
  root.append(modal);
  sfx.cheer();
}
