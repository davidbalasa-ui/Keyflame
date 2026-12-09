// A dragon's Spelling powers drawn into its own art, as plain SVG strings (no DOM), so home,
// the nest and the race can all show them and tests can read them. Looks only.

import { SIT } from './art/cel';
import { stageFor, usingSimpleArt } from './dragons';
import { runeIndex } from './runeTower';
import { boltOf, hasPower, powerLevel } from './spellPowers';
import type { OwnedDragon } from '../save/store';

/** Where the mouth and the flank sit in the dragon art (all tribes face right). */
export const MOUTH = { x: 212, y: 46 };
export const FLANK = [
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


let artId = 0;
const STAGE_SCALE = { hatchling: 0.8, young: 0.9, adult: 1 } as const;
const r1 = (n: number): string => n.toFixed(1);

export interface PowerArtOptions {
  /** The art was drawn with pose 'sit' (home cave, nest cards). */
  sit?: boolean;
  /** Leave the aura out (the race lane draws its own flat one behind the racer). */
  noAura?: boolean;
  /** Add the hidden breath and bolt, which play when an ancestor gets the class `pw-blast`. */
  blast?: boolean;
}

/**
 * The same dragon art string with its Spelling powers drawn inside it: the aura behind and the
 * rune marks on its side (and, when asked, the breath and bolt). Home, the nest and the race
 * use this, so a power earned in Spelling shows wherever the dragon does. Everything is still:
 * no filters and no animation, so it costs nothing per frame (Safari on iPad). Looks only.
 */
export function powerArt(d: OwnedDragon, art: string, o: PowerArtOptions = {}): string {
  const runes = (d.runes ?? []).slice(-FLANK.length);
  const level = powerLevel(d);
  const open = art.indexOf('>') + 1;
  const close = art.lastIndexOf('</svg>');
  if ((!level && !runes.length) || open <= 0 || close < 0) return art;
  const id = `pw${++artId}`;
  const sit = !!o.sit && !usingSimpleArt();
  const sc = STAGE_SCALE[stageFor(d.xp)];
  const [b1, b2] = boltOf(d).colors;
  // The same frames the art hangs its body and head on (art/cel.ts rigFrame), so marks sit on
  // the flank and breath leaves the mouth in both poses and at every age.
  const s = sit ? sc * SIT.scale : sc;
  const frame = `translate(${r1(120 - 120 * s + (sit ? SIT.shift[0] : 0))} ${r1(78 - 78 * s + (sit ? SIT.shift[1] : 0))}) scale(${+s.toFixed(2)})`;
  const lean = sit ? ` rotate(${SIT.lean} ${SIT.hip[0]} ${SIT.hip[1]})` : '';
  const bright = hasPower(d, 'bright-aura');
  const aura =
    hasPower(d, 'aura') && !o.noAura
      ? `<defs><radialGradient id="${id}a"><stop offset="0" stop-color="${b2}" stop-opacity="${bright ? 0.8 : 0.6}"/><stop offset="0.55" stop-color="${b1}" stop-opacity="${bright ? 0.4 : 0.28}"/><stop offset="1" stop-color="${b1}" stop-opacity="0"/></radialGradient></defs><ellipse class="pw-aura" cx="${sit ? 118 : 112}" cy="${sit ? 80 : 72}" rx="${bright ? 136 : 120}" ry="${bright ? 84 : 74}" fill="url(#${id}a)"/>`
      : '';
  const paths = runes.map((r, n) => `<path transform="translate(${FLANK[n][0]} ${FLANK[n][1]})" d="${runePath(runeIndex(r))}"/>`).join('');
  const marks = paths
    ? `<g class="pw-runes" transform="${frame}${lean}" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#3bc9db" stroke-width="6" opacity="0.4">${paths}</g><g stroke="#e3fafc" stroke-width="2.6">${paths}</g></g>`
    : '';
  let fire = '';
  if (o.blast && hasPower(d, 'breath')) {
    const big = hasPower(d, 'big-breath');
    const reach = MOUTH.x + (big ? 76 : 46);
    const spread = big ? 26 : 15;
    const zig = `M${MOUTH.x + 4} ${MOUTH.y} l22 -11 l14 14 l20 -16 l14 14 l20 -10`;
    const head = sit ? `translate(${SIT.hip[0]} ${SIT.hip[1]}) rotate(${SIT.lean}) translate(${184 - SIT.hip[0]} ${52 - SIT.hip[1]}) rotate(${-SIT.lean - 6}) translate(-184 -52)` : '';
    fire =
      `<defs><linearGradient id="${id}b" x1="0" x2="1"><stop offset="0" stop-color="#fff3bf"/><stop offset="0.4" stop-color="${b1}"/><stop offset="1" stop-color="${b1}" stop-opacity="0"/></linearGradient></defs>` +
      `<g transform="${frame}${head ? ` ${head}` : ''}"><g class="pd-breath"><path d="M${MOUTH.x} ${MOUTH.y} L${reach} ${MOUTH.y - spread} Q${reach + 12} ${MOUTH.y} ${reach} ${MOUTH.y + spread} Z" fill="url(#${id}b)"/>` +
      (hasPower(d, 'star-breath') ? `<g fill="#fff">${[0, 1, 2].map((n) => `<circle cx="${MOUTH.x + 16 + n * 18}" cy="${MOUTH.y + (n % 2 ? -5 : 5)}" r="2.4"/>`).join('')}</g>` : '') +
      `</g>` +
      (hasPower(d, 'bolt') ? `<g class="pd-bolt"><path d="${zig}" fill="none" stroke="${b1}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="${zig}" fill="none" stroke="${b2}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/></g>` : '') +
      `</g>`;
  }
  return `${art.slice(0, open)}${aura}${art.slice(open, close)}${marks}${fire}</svg>`;
}

