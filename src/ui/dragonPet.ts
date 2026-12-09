// Petting a dragon: a tap gives a happy squish, a happy face, a few heart and ember puffs and a
// chirp in the dragon's own voice. Every few taps it does a loop-the-loop. Nothing is earned,
// so there is nothing to farm: it is only there because dragons should answer a touch.

import { stageFor, type Stage, type TribeId } from '../game/dragons';
import type { OwnedDragon } from '../save/store';
import { hasProfile, profile } from './app';
import { h } from './dom';
import { chirp, voiceFollows, type Voice } from './dragonVoice';
import { sfx } from './sound';
import { blastOnce } from './spellFx';

voiceFollows(() => !hasProfile() || profile().settings.sound !== false);

const LOOP_EVERY = 5;
/** A dragon with Spelling breath shows it off on every third pet (never on the loop). */
const BLAST_EVERY = 3;
const HAPPY_MS = 1100;
const HEART = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 17.5 C4 13 1.5 9.6 1.5 6.6 C1.5 4 3.5 2.2 5.8 2.2 C7.6 2.2 9.1 3.2 10 4.8 C10.9 3.2 12.4 2.2 14.2 2.2 C16.5 2.2 18.5 4 18.5 6.6 C18.5 9.6 16 13 10 17.5Z" fill="#ff6b9d" stroke="#7a1f3d" stroke-width="1.6" stroke-linejoin="round"/><path d="M5 6.4 C5 5 6 4.2 7 4.2" stroke="#ffd0df" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>';
const EMBER = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.5 C11 6 15.5 7.5 15.5 12.4 C15.5 15.8 13 18.5 10 18.5 C7 18.5 4.5 15.8 4.5 12.4 C4.5 9.6 6.4 8.4 7 6 C8.4 7 8.6 8.4 8.6 9.4 C9.6 7.6 10.4 4.6 10 1.5Z" fill="#ff922b" stroke="#7a2e00" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 10.5 C10.6 12.4 12.6 13 12.6 15 C12.6 16.4 11.4 17.4 10 17.4 C8.6 17.4 7.4 16.4 7.4 15 C7.4 13.4 9.4 12.6 10 10.5Z" fill="#ffe066"/></svg>';

export const voiceOf = (d: { tribe: TribeId; skin?: OwnedDragon['skin'] }): Voice => (d.skin === 'starglint' ? 'starglint' : d.tribe);

/** Shows the happy face on a dragon drawing for a moment (or for good, with ms = 0). */
const faces = new WeakMap<Element, number>();
export function happyFor(art: Element, ms = HAPPY_MS): void {
  const svg = art.matches('svg.dragon') ? art : art.querySelector('svg.dragon');
  if (!svg) return;
  svg.classList.add('mood-happy');
  window.clearTimeout(faces.get(svg));
  if (ms > 0) faces.set(svg, window.setTimeout(() => svg.classList.remove('mood-happy'), ms));
}

/** A few hearts and embers drifting up from the top of `over`. They take no taps and tidy themselves away. */
export function puffs(over: HTMLElement, count = 3): void {
  for (let i = 0; i < count; i++) {
    const x = 28 + Math.random() * 44;
    const puff = h('span', { class: 'pet-puff', 'aria-hidden': 'true', style: `left:${x.toFixed(0)}%;--dx:${(Math.random() * 40 - 20).toFixed(0)}px;--turn:${(Math.random() * 40 - 20).toFixed(0)}deg;animation-delay:${i * 70}ms`, html: i % 2 ? EMBER : HEART });
    over.append(puff);
    window.setTimeout(() => puff.remove(), 1000 + i * 70);
  }
}

/** Plays a one-shot class on an element again, a frame after taking it off. */
function again(el: HTMLElement, cls: string, others: string[]): void {
  el.classList.remove(cls, ...others);
  requestAnimationFrame(() => el.classList.add(cls));
}

/** One pet: face, squish or loop, puffs and a chirp. `n` is how many times this dragon has been petted here. */
export function pet(box: HTMLElement, art: HTMLElement, voice: Voice, stage: Stage, n: number): void {
  const loop = n % LOOP_EVERY === 0;
  happyFor(art, loop ? HAPPY_MS + 500 : HAPPY_MS);
  again(art, loop ? 'pet-loop' : 'pet-squish', ['pet-loop', 'pet-squish']);
  puffs(box, loop ? 5 : 3);
  chirp(voice, stage, n);
  // Keep petting and it settles into a low purr under the chirp (not on the loop: that one is a whoop).
  if (n > 1 && !loop) sfx.purr(stage, voice);
}

/** Wraps a dragon drawing in a real button that pets it. */
export function petButton(art: HTMLElement, d: { name: string; tribe: TribeId; xp: number; skin?: OwnedDragon['skin'] }, cls = ''): HTMLButtonElement {
  let n = 0;
  const btn = h('button', { class: `pet-btn ${cls}`.trim(), type: 'button', 'aria-label': `Pet ${d.name}` }, art);
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    pet(btn, art, voiceOf(d), stageFor(d.xp), ++n);
    if (n % BLAST_EVERY === 0 && n % LOOP_EVERY !== 0) blastOnce(art);
  });
  return btn;
}
