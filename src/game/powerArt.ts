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


/** Rune ink for each mark, as [line, glow]: cyan, then gold, then a rainbow. */
const RAINBOW: Array<[string, string]> = [['#c5f6fa', '#3bc9db'], ['#ffec99', '#ffa94d'], ['#ffdeeb', '#f783ac'], ['#d3f9d8', '#69db7c'], ['#e5dbff', '#9775fa']];
export function runeInks(d: Pick<OwnedDragon, 'spark'>): { kind: 'cyan' | 'gold' | 'rainbow'; of: (n: number) => [string, string] } {
  if (hasPower(d, 'rainbow-runes')) return { kind: 'rainbow', of: (n) => RAINBOW[n % RAINBOW.length] };
  if (hasPower(d, 'gold-runes')) return { kind: 'gold', of: () => ['#fff3bf', '#ffa94d'] };
  return { kind: 'cyan', of: () => ['#e3fafc', '#3bc9db'] };
}

/** How far the breath reaches past the mouth and how wide it opens. */
export const breathSize = (d: Pick<OwnedDragon, 'spark'>): { reach: number; spread: number } =>
  hasPower(d, 'giant-breath') ? { reach: 112, spread: 38 } : hasPower(d, 'big-breath') ? { reach: 88, spread: 30 } : { reach: 50, spread: 16 };

/** The bolt from the mouth; with Twin bolt, a second one forks below it. */
export function boltPaths(d: Pick<OwnedDragon, 'spark' | 'tribe' | 'skin'>): string {
  const [b1, b2] = boltOf(d).colors;
  const zig = `M${MOUTH.x + 4} ${MOUTH.y} l26 -12 l16 16 l24 -18 l16 16 l26 -12`;
  const one = `<path d="${zig}" fill="none" stroke="${b1}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="${zig}" fill="none" stroke="${b2}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`;
  return hasPower(d, 'twin-bolt') ? `${one}<g transform="translate(0 ${MOUTH.y * 2 + 10}) scale(1 -1)">${one}</g>` : one;
}

const STAR = 'M0 -7 L1.8 -1.8 L7 0 L1.8 1.8 L0 7 L-1.8 1.8 L-7 0 L-1.8 -1.8Z';
const SPARKLE_AT = [[30, 34, 1], [150, 2, 0.8], [226, 100, 0.9], [58, 124, 0.7], [196, 6, 0.6]] as const;
/** Sparkles around the dragon (Power step), or ''. */
export const sparkleMarks = (d: Pick<OwnedDragon, 'spark'>): string =>
  hasPower(d, 'sparkles') ? `<g class="pw-sparkles" fill="#fff9db">${SPARKLE_AT.map(([x, y, k]) => `<path transform="translate(${x} ${y}) scale(${k})" d="${STAR}"/>`).join('')}</g>` : '';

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
      ? `<defs><radialGradient id="${id}a"><stop offset="0" stop-color="${b2}" stop-opacity="${bright ? 0.8 : 0.6}"/><stop offset="0.55" stop-color="${b1}" stop-opacity="${bright ? 0.4 : 0.28}"/><stop offset="0.8" stop-color="${b2}" stop-opacity="${bright ? 0.62 : 0.5}"/><stop offset="0.9" stop-color="#fff" stop-opacity="${bright ? 0.4 : 0.3}"/><stop offset="1" stop-color="${b2}" stop-opacity="0"/></radialGradient></defs><ellipse class="pw-aura" cx="${sit ? 118 : 112}" cy="${sit ? 80 : 72}" rx="${bright ? 136 : 120}" ry="${bright ? 84 : 74}" fill="url(#${id}a)"/>${hasPower(d, 'aura-ring') ? `<ellipse class="pw-ring" cx="${sit ? 118 : 112}" cy="${sit ? 80 : 72}" rx="118" ry="72" fill="none" stroke="${b2}" stroke-width="2.4" stroke-dasharray="2 9" stroke-linecap="round" opacity="0.8"/>` : ''}`
      : '';
  const inks = runeInks(d);
  const at = (n: number): string => `transform="translate(${FLANK[n][0]} ${FLANK[n][1]})"`;
  const marks = runes.length
    ? `<g class="pw-runes" transform="${frame}${lean}" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke-width="6" opacity="0.4">${runes.map((r, n) => `<path ${at(n)} stroke="${inks.of(n)[1]}" d="${runePath(runeIndex(r))}"/>`).join('')}</g><g stroke-width="2.6">${runes.map((r, n) => `<path ${at(n)} stroke="${inks.of(n)[0]}" d="${runePath(runeIndex(r))}"/>`).join('')}</g></g>`
    : '';
  let fire = '';
  if (o.blast && hasPower(d, 'breath')) {
    const { reach, spread } = breathSize(d);
    const end = MOUTH.x + reach;
    const head = sit ? `translate(${SIT.hip[0]} ${SIT.hip[1]}) rotate(${SIT.lean}) translate(${184 - SIT.hip[0]} ${52 - SIT.hip[1]}) rotate(${-SIT.lean - 6}) translate(-184 -52)` : '';
    fire =
      `<defs><linearGradient id="${id}b" x1="0" x2="1"><stop offset="0" stop-color="#fff3bf"/><stop offset="0.4" stop-color="${b1}"/><stop offset="1" stop-color="${b1}" stop-opacity="0"/></linearGradient></defs>` +
      `<g transform="${frame}${head ? ` ${head}` : ''}"><g class="pd-breath"><path d="M${MOUTH.x} ${MOUTH.y} L${end} ${MOUTH.y - spread} Q${end + 12} ${MOUTH.y} ${end} ${MOUTH.y + spread} Z" fill="url(#${id}b)"/>` +
      (hasPower(d, 'star-breath') ? `<g fill="#fff">${[0, 1, 2].map((n) => `<circle cx="${MOUTH.x + 16 + n * 18}" cy="${MOUTH.y + (n % 2 ? -5 : 5)}" r="2.4"/>`).join('')}</g>` : '') +
      `</g>` +
      (hasPower(d, 'bolt') ? `<g class="pd-bolt">${boltPaths(d)}</g>` : '') +
      `</g>`;
  }
  const extra = o.noAura ? '' : sparkleMarks(d);
  return `${art.slice(0, open)}${aura}${art.slice(open, close)}${marks}${extra}${fire}</svg>`;
}

