// A dragon wearing its Spelling powers: aura behind, glowing rune markings on its side, and
// breath or a bolt from its mouth when it celebrates. Drawn as two SVG layers in the dragon's
// own viewBox around the normal dragon art, so every tribe and stage gets them.

import { dragonSvg, eggSvg, stageFor } from '../game/dragons';
import { runeIndex } from '../game/runeTower';
import { boltOf, hasPower } from '../game/spellPowers';
import type { OwnedDragon } from '../save/store';
import { h, svg } from './dom';
import { hasProfile, profile } from './app';

const VIEW = '-26 -12 266 162';
/** Quest crests: a row of glowing gems that floats under the tail (clear of every tribe's legs and wings). */
const CREST_AT = [[-16, 120], [-2, 128], [13, 133], [28, 136], [43, 137], [58, 137], [73, 135]] as const;
const CREST_COLORS = ['#ffd43b', '#74c0fc', '#b197fc', '#8ce99a', '#ff8787', '#ffa94d', '#66d9e8', '#f783ac'];
/** The crests on a dragon as SVG (in the dragon art's own view box), or '' when it has none. */
export function crestMarks(crests: readonly string[] | undefined): string {
  if (!crests?.length) return '';
  const gems = crests.slice(-CREST_AT.length).map((id, n) => {
    const [x, y] = CREST_AT[n];
    const c = CREST_COLORS[[...id].reduce((a, ch) => a + ch.charCodeAt(0), 0) % CREST_COLORS.length];
    return `<g transform="translate(${x} ${y})"><circle r="9" fill="${c}" opacity="0.28"/><path d="M0 -7 L5 0 L0 7 L-5 0 Z" fill="${c}" stroke="#fff" stroke-width="1.2"/><path d="M0 -7 L5 0 L0 0 Z" fill="#fff" opacity="0.45"/></g>`;
  });
  return `<g class="pd-crests">${gems.join('')}</g>`;
}

/** The dragon art with its quest crests on top, for finish cards and the quest map. */
export function crestDragon(d: OwnedDragon, cls = '', extraClass = ''): HTMLElement {
  const marks = crestMarks(d.crests);
  return h(
    'div',
    { class: `pd ${cls}`, 'aria-hidden': 'true' },
    svg(dragonSvg(d.tribe, d.palette, stageFor(d.xp), extraClass, d.skin, d.marking, d.stars), 'pd-art'),
    marks ? svg(`<svg viewBox="${VIEW}" aria-hidden="true">${marks}</svg>`, 'pd-layer pd-top') : null,
  );
}

/** Where the mouth and the flank sit in the dragon art (all tribes face right). */
const MOUTH = { x: 212, y: 46 };
const FLANK = [
  [96, 78], [112, 72], [128, 78], [104, 92], [120, 90], [136, 92], [88, 92], [144, 80],
] as const;

// Rune glyphs: a straight stave with two branches picked from eight strokes, so each of the
// tower's units gets its own mark. Drawn for a 10 x 14 box centered on 0,0.
const STROKES = ['M0 -7 L5 -3', 'M0 -7 L-5 -3', 'M0 -1 L5 3', 'M0 -1 L-5 3', 'M0 3 L5 7', 'M0 3 L-5 7', 'M-4 -4 L4 -4', 'M-4 2 L4 6'];
export function runePath(i: number): string {
  const pairs: Array<[number, number]> = [];
  for (let a = 0; a < STROKES.length; a++) for (let b = a + 1; b < STROKES.length; b++) pairs.push([a, b]);
  const [a, b] = pairs[i % pairs.length];
  const third = i >= pairs.length ? ` ${STROKES[(a + b + 3) % STROKES.length]}` : '';
  return `M0 -7 L0 7 ${STROKES[a]} ${STROKES[b]}${third}`;
}

/** A rune glyph on its own, for doors, dots and cards. */
export function runeSvg(id: string | number, cls = 'rune'): string {
  const i = typeof id === 'number' ? id : runeIndex(id);
  return `<svg class="${cls}" viewBox="-8 -10 16 20" aria-hidden="true"><path d="${runePath(i)}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

/**
 * A rune that carves itself: the stave, then each branch, one stroke after another. Each stroke
 * is its own path of length 1, so CSS can draw it with stroke-dashoffset (13-rune-tower.css).
 * With Less motion on, the whole rune is simply there.
 */
export function runeCarveSvg(id: string | number, cls = 'rune rune-carve'): string {
  const i = typeof id === 'number' ? id : runeIndex(id);
  const strokes = runePath(i).split('M').filter(Boolean).map((d) => `M${d.trim()}`);
  const groove = `<path d="${runePath(i)}" class="rc-groove" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>`;
  const cut = strokes.map((d, n) => `<path d="${d}" class="rc-stroke" style="--n:${n}" pathLength="1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`).join('');
  return `<svg class="${cls}" style="--strokes:${strokes.length}" viewBox="-8 -10 16 20" aria-hidden="true">${groove}${cut}</svg>`;
}

/** A rider with no dragon yet sees their own egg (the one in their nest), not a system emoji. */
export function waitingEgg(cls = 'wait-egg'): HTMLElement {
  const nest = hasProfile() ? profile().nest : null;
  return svg(eggSvg(nest?.tribe ?? 'emberback', 0, nest?.seed ?? 1), cls);
}

export interface PowerDragon {
  el: HTMLElement;
  /** Breathes (and throws its bolt once it has one). Big = a rune storm. */
  blast: (big?: boolean) => void;
}

let fxId = 0;

/** The dragon with its powers. With no dragon, an egg waits. */
export function powerDragon(d: OwnedDragon | null, cls = '', extraClass = 'flap'): PowerDragon {
  if (!d) return { el: h('div', { class: `pd pd-egg ${cls}`, 'aria-hidden': 'true' }, waitingEgg()), blast: () => undefined };
  const id = `pf${++fxId}`;
  const big = hasPower(d, 'big-breath');
  const bolt = hasPower(d, 'bolt');
  const aura = hasPower(d, 'aura');
  const bright = hasPower(d, 'bright-aura');
  const stars = hasPower(d, 'star-breath');
  const [b1, b2] = boltOf(d).colors;
  const reach = big ? 300 : 262;
  const spread = big ? 30 : 16;
  const behind = aura
    ? `<svg class="pd-aura${bright ? ' bright' : ''}" viewBox="${VIEW}" aria-hidden="true"><defs><radialGradient id="${id}a"><stop offset="0" stop-color="${b2}" stop-opacity="0.75"/><stop offset="0.55" stop-color="${b1}" stop-opacity="0.35"/><stop offset="1" stop-color="${b1}" stop-opacity="0"/></radialGradient></defs><ellipse cx="112" cy="72" rx="${bright ? 150 : 128}" ry="${bright ? 96 : 82}" fill="url(#${id}a)"/></svg>`
    : '';
  const runes = (d.runes ?? []).slice(-FLANK.length);
  const marks = runes.map((r, n) => `<path transform="translate(${FLANK[n][0]} ${FLANK[n][1]})" d="${runePath(runeIndex(r))}"/>`).join('');
  const breath = hasPower(d, 'breath')
    ? `<g class="pd-breath"><path d="M${MOUTH.x} ${MOUTH.y} L${reach} ${MOUTH.y - spread} Q${reach + 14} ${MOUTH.y} ${reach} ${MOUTH.y + spread} Z" fill="url(#${id}b)"/>${stars ? `<g fill="#fff">${[0, 1, 2, 3].map((n) => `<circle cx="${MOUTH.x + 18 + n * 20}" cy="${MOUTH.y + (n % 2 ? -6 : 6)}" r="2.4"/>`).join('')}</g>` : ''}</g>`
    : `<g class="pd-breath small"><circle cx="${MOUTH.x + 10}" cy="${MOUTH.y}" r="5" fill="#ffe066"/><circle cx="${MOUTH.x + 22}" cy="${MOUTH.y - 4}" r="3" fill="#fff3bf"/></g>`;
  const zig = `M${MOUTH.x + 4} ${MOUTH.y} L${MOUTH.x + 30} ${MOUTH.y - 12} L${MOUTH.x + 46} ${MOUTH.y + 4} L${MOUTH.x + 70} ${MOUTH.y - 14} L${MOUTH.x + 86} ${MOUTH.y + 2} L${MOUTH.x + 112} ${MOUTH.y - 10}`;
  const boltSvg = bolt ? `<g class="pd-bolt"><path d="${zig}" fill="none" stroke="${b1}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="${zig}" fill="none" stroke="${b2}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/></g>` : '';
  const front = `<svg class="pd-front" viewBox="${VIEW}" aria-hidden="true"><defs><linearGradient id="${id}b" x1="0" x2="1"><stop offset="0" stop-color="#fff3bf"/><stop offset="0.4" stop-color="${b1}"/><stop offset="1" stop-color="${b1}" stop-opacity="0"/></linearGradient></defs>${crestMarks(d.crests)}${marks ? `<g class="pd-runes" fill="none" stroke="#c5f6fa" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">${marks}</g>` : ''}${breath}${boltSvg}</svg>`;
  const el = h(
    'div',
    { class: `pd ${cls}${aura ? ' has-aura' : ''}`, 'aria-hidden': 'true' },
    behind ? svg(behind, 'pd-layer pd-back') : null,
    svg(dragonSvg(d.tribe, d.palette, stageFor(d.xp), extraClass, d.skin, d.marking, d.stars), 'pd-art'),
    svg(front, 'pd-layer pd-top'),
  );
  let timer = 0;
  return {
    el,
    blast: (stormy = false) => {
      el.classList.remove('blast', 'storm');
      void el.offsetWidth;
      el.classList.add('blast');
      if (stormy && bolt) el.classList.add('storm');
      clearTimeout(timer);
      timer = window.setTimeout(() => el.classList.remove('blast', 'storm'), 900);
    },
  };
}
