// Pieces shared by the Math and Spelling screens: the level grid, the round's dots,
// the big tap pads and the finish card.

import type { DrillRewards } from '../game/progress';
import { activeDragon } from '../game/progress';
import { dragonSvg, stageFor } from '../game/dragons';
import { growthLevel, growthProgress, toNextGrowth } from '../game/dragonGrowth';
import type { DrillProgress, Profile } from '../save/store';
import { button, h, svg, type Child } from './dom';
import { finishBar } from './finishBar';
import { sfx } from './sound';
import { crestDragon, waitingEgg } from './spellFx';
import type { MathPath } from '../game/mathPaths';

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

export type DrillMode = 'math' | 'spelling';
export const GROWTH_WORD: Record<DrillMode, { name: string; icon: string }> = {
  math: { name: 'Strength', icon: '💪' },
  spelling: { name: 'Power', icon: '✨' },
};

/** What Math and Spelling have given a dragon, as text: "💪 4 · ✨ 7" ('' when it has neither yet). */
export const growthMarkText = (d: { might?: number; spark?: number }, spoken = false): string =>
  (['math', 'spelling'] as const)
    .map((m) => ({ w: GROWTH_WORD[m], lv: growthLevel(d[m === 'math' ? 'might' : 'spark'] ?? 0) }))
    .filter((x) => x.lv > 0)
    .map((x) => (spoken ? `${x.w.name} ${x.lv}` : `${x.w.icon} ${x.lv}`))
    .join(spoken ? ', ' : ' · ');

/** The same as a small mark for the nest card and home: Strength and Power show outside Math and Spelling too. */
export function growthMarks(d: { might?: number; spark?: number }, cls = ''): HTMLElement | null {
  const text = growthMarkText(d);
  return text ? h('small', { class: `growth-marks ${cls}`.trim() }, h('span', { 'aria-hidden': 'true' }, text), h('span', { class: 'sr-only' }, growthMarkText(d, true))) : null;
}

/**
 * The dragon this round grows, with its Strength (Math) or Power (Spelling) bar. It fills as
 * answers come in. A rider with no dragon yet sees an egg: the points wait for the first hatch.
 */
export function growthMeter(p: Profile, mode: DrillMode): { el: HTMLElement; update: (earned: number) => void } {
  const d = activeDragon(p);
  const key = mode === 'math' ? 'might' : 'spark';
  const word = GROWTH_WORD[mode];
  const base = d ? d[key] ?? 0 : drillState(p, mode).bank ?? 0;
  const fill = h('span', {});
  const label = h('small', { class: 'gm-label' });
  const el = h(
    'div',
    { class: `growth-meter gm-${mode}` },
    d ? svg(dragonSvg(d.tribe, d.palette, stageFor(d.xp), '', d.skin, d.marking, d.stars), 'gm-dragon') : h('span', { class: 'gm-egg', 'aria-hidden': 'true' }, waitingEgg()),
    h('span', { class: 'gm-bar', 'aria-hidden': 'true' }, fill),
    label,
  );
  const update = (earned: number): void => {
    const pts = base + earned;
    fill.style.width = `${Math.round(growthProgress(pts) * 100)}%`;
    label.textContent = d ? `${word.icon} ${word.name} ${growthLevel(pts)}` : `${word.icon} ${pts}`;
  };
  update(0);
  return { el, update };
}

/** The finish card: picture cards, then the usual Home / Nest / play-again bar. */
export function drillResult(root: HTMLElement, p: Profile, mode: DrillMode, o: { title: string; firstTry: number; total: number; reward: DrillRewards; again: () => void; levels: () => void; praise?: string | null; climb?: { from: number; to: number }; lit?: MathPath[]; /** Math: one more tile (Meteor Defense's score). */ tile?: { icon: string; value: string; label: string } }): void {
  const card = (icon: string, value: string, label: string, cls = ''): HTMLElement =>
    h('div', { class: `lr-card ${cls}` }, h('span', { class: 'lr-icon', 'aria-hidden': 'true' }, icon), h('strong', {}, value), h('small', {}, label));
  const d = activeDragon(p);
  const lit = o.lit ?? [];
  const word = GROWTH_WORD[mode];
  const r = o.reward;
  const levelUp = r.levelAfter > r.levelBefore;
  // Math: three tiles at most, and the dragon's growth as one line with what is left to the next level.
  const math = mode === 'math';
  const pts = d ? d[math ? 'might' : 'spark'] ?? 0 : drillState(p, mode).bank ?? 0;
  const left = toNextGrowth(pts);
  const growth = !math
    ? null
    : h(
        'p',
        { class: `drill-growth${levelUp ? ' up' : ''}` },
        h('strong', {}, `${word.icon} +${r.points}`),
        h('span', { class: 'gm-bar', 'aria-hidden': 'true' }, h('span', { style: `width:${Math.round(growthProgress(pts) * 100)}%` })),
        h('span', {}, !d ? 'for your first dragon' : left === null ? `${d.name} is fully grown` : `${levelUp ? `${word.name} ${r.levelAfter}! ` : ''}Next growth in ${left}`),
      );
  const cards = math
    ? [
        o.tile ? card(o.tile.icon, o.tile.value, o.tile.label) : null,
        card('⭐', `${o.firstTry}/${o.total}`, 'First try'),
        !o.tile && o.climb && o.climb.to > o.climb.from ? card('📈', `${o.climb.from} → ${o.climb.to}`, 'SmartScore', 'climb') : null,
        card('🔥', `+${r.embers}`, 'Embers'),
      ]
    : [
        card('⭐', `${o.firstTry}/${o.total}`, 'First try'),
        // Then vs now: how far this round moved the skill's SmartScore.
        o.climb && o.climb.to > o.climb.from ? card('📈', `${o.climb.from} → ${o.climb.to}`, 'SmartScore', 'climb') : null,
        card('🔥', `+${r.embers}`, 'Embers'),
        card(word.icon, `+${r.points}`, d ? word.name : 'For your first dragon'),
        levelUp ? card('🆙', `${word.name} ${r.levelAfter}`, d?.name ?? '', 'gold') : null,
      ];
  const modal = h(
    'div',
    { class: 'modal-backdrop' },
    h(
      'div',
      { class: `modal lesson-result drill-result result-${mode}` },
      d && lit.length ? crestDragon(d, 'modal-dragon level-up crest-new') : d ? svg(dragonSvg(d.tribe, d.palette, stageFor(d.xp), '', d.skin, d.marking, d.stars), `modal-dragon${levelUp ? ' level-up' : ''}`) : null,
      h('h2', {}, levelUp ? `${d?.name ?? 'Your dragon'} grew!` : o.title),
      // Quest map surprise: a chapter just lit, and the dragon's tail now sparkles with a new gem.
      lit.length ? h('p', { class: 'drill-crest' }, `✨ Chapter lit: ${lit.map((x) => x.title).join(', ')}! ${d ? `Look at ${d.name}'s tail.` : 'Your first dragon will wear it.'}`) : null,
      o.praise ? h('p', { class: `drill-praise${math ? ' hero' : ''}` }, o.praise) : null,
      h('div', { class: 'lr-cards' }, ...cards),
      growth,
      finishBar(button('↻ Again', o.again), [button(math ? 'Pick another' : 'Levels', o.levels, 'btn ghost small')]),
    ),
  );
  root.append(modal);
  if (levelUp || lit.length) sfx.fanfare();
  else sfx.cheer();
}
