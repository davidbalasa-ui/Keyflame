// Meteor Defense: a right answer powers the shot. The answered picture (or math line) folds into
// its own answer, becomes a ball of light, and flies to the dragon, which breathes it out.
// The move is the same for all math, so kids learn to read it; how the question folds fits what it
// is: lines spin and collapse, a sum slides together, two sides of an equation meet, gems stream in.

import type { Problem } from '../game/mathSkills/types';

/** The ways a question can fold into its answer. */
export type Fold = 'spin' | 'merge' | 'balance' | 'stream' | 'whirl' | 'drop' | 'roll' | 'flat' | 'snap' | 'gather';

/** Picks the fold that fits the question. */
export function foldFor(p: Problem): Fold {
  switch (p.visual?.kind) {
    case 'parallel':
    case 'angle':
    case 'triangle':
    case 'rightTri':
      return 'spin';
    case 'clock':
    case 'circle':
      return 'whirl';
    case 'bars':
      return 'drop';
    case 'numberLine':
      return 'roll';
    case 'prism':
    case 'grid':
    case 'rect':
    case 'areaModel':
      return 'flat';
    case 'fracBar':
    case 'blocks':
      return 'snap';
    case 'hoard':
    case 'dots':
    case 'meteors':
    case 'nests':
    case 'logs':
    case 'logRect':
      return 'stream';
  }
  if (!p.big) return 'gather';
  return /[=<>≤≥☐]/.test(p.big) ? 'balance' : 'merge';
}

/** The ball of light's color: shapes blue, fractions and data green, stories violet, numbers gold. */
const GLOW: Record<Fold, string> = { spin: '#74c0fc', flat: '#74c0fc', whirl: '#74c0fc', roll: '#8ce99a', drop: '#8ce99a', snap: '#8ce99a', gather: '#d0a9ff', stream: '#ffd43b', merge: '#ffd43b', balance: '#ffa94d' };

/** One piece on its way to the answer: how far it has to go, and which piece it is. */
interface Piece {
  dx: number;
  dy: number;
  /** 0 for the first piece, 1 for the last. */
  k: number;
  odd: boolean;
}
interface Move {
  frames: Keyframe[];
  /** When it starts, 0 to 1 of the spare time. */
  wait: number;
}
const pose = (x: number, y: number, turn: number, sx: number, sy = sx): string => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${turn}deg) scale(${sx}, ${sy})`;
const START: Keyframe = { transform: pose(0, 0, 0, 1), opacity: 1 };
const end = (dx: number, dy: number, turn = 0): Keyframe => ({ transform: pose(dx, dy, turn, 0.05), opacity: 0.2 });

const MOVES: Record<Fold, (p: Piece) => Move> = {
  // Lines spin apart and collapse into the angle.
  spin: ({ dx, dy, k, odd }) => ({ frames: [START, { transform: pose(dx * 0.25, dy * 0.25, odd ? -110 : 110, 0.8), opacity: 1, offset: 0.5 }, end(dx, dy, odd ? -270 : 270)], wait: k * 0.4 }),
  // Everything turns once around itself, like a wheel, then shrinks in.
  whirl: ({ dx, dy, k }) => ({ frames: [START, { transform: pose(0, 0, 200, 1.06), opacity: 1, offset: 0.55 }, end(dx, dy, 420)], wait: k * 0.15 }),
  // The numbers slide along the line into the answer, one after another.
  merge: ({ dx, dy, k }) => ({ frames: [START, { transform: pose(-dx * 0.06, 0, 0, 1.12), opacity: 1, offset: 0.25 }, end(dx, dy)], wait: (1 - k) * 0.9 }),
  // Both sides lift, meet, and settle into the answer.
  balance: ({ dx, dy, k, odd }) => ({ frames: [START, { transform: pose(dx * 0.1, odd ? -16 : 16, odd ? 8 : -8, 1.05), opacity: 1, offset: 0.4 }, end(dx, dy)], wait: Math.abs(k - 0.5) * 0.3 }),
  // Gems, eggs and logs hop in one by one.
  stream: ({ dx, dy, k }) => ({ frames: [START, { transform: pose(dx * 0.35, dy * 0.35 - 26, 40, 0.9), opacity: 1, offset: 0.5 }, end(dx, dy, 120)], wait: k }),
  // The bars sink to the floor, then run along it to the answer.
  drop: ({ dx, dy, k }) => ({ frames: [START, { transform: pose(0, 0, 0, 1, 0.08), opacity: 1, offset: 0.5 }, end(dx, dy)], wait: k * 0.7 }),
  // The line rolls up from its far ends to the dot.
  roll: ({ dx, dy, k }) => ({ frames: [START, { transform: pose(dx * 0.7, 0, dx > 0 ? 180 : -180, 0.7), opacity: 1, offset: 0.65 }, end(dx, dy, dx > 0 ? 360 : -360)], wait: (1 - Math.min(1, Math.abs(k - 0.5) * 2)) * 0.6 }),
  // The box or grid folds flat, like paper, then slips in.
  flat: ({ dx, dy, k }) => ({ frames: [START, { transform: pose(dx * 0.2, dy * 0.2, 0, 0.95, 0.1), opacity: 1, offset: 0.5 }, end(dx, dy, 90)], wait: k * 0.5 }),
  // Slices and blocks snap together, then shrink as one.
  snap: ({ dx, dy, k }) => ({ frames: [START, { transform: pose(dx * 0.85, 0, 0, 0.9), opacity: 1, offset: 0.45 }, { transform: pose(dx * 0.9, dy * 0.3, 0, 0.7), opacity: 1, offset: 0.65 }, end(dx, dy)], wait: k * 0.25 }),
  // The words of a story whoosh in, in reading order.
  gather: ({ dx, dy, k, odd }) => ({ frames: [START, { transform: pose(dx * 0.2, dy * 0.2 + (odd ? 10 : -10), odd ? 10 : -10, 0.95), opacity: 1, offset: 0.35 }, end(dx, dy, 30)], wait: k * 0.8 }),
};

/** How long each part lasts, in ms. */
export const CHARGE = { lock: 220, fold: 520, fly: 340, gulp: 120 };
/** From the right answer to the dragon's breath. */
export const CHARGE_MS = CHARGE.lock + CHARGE.fold + CHARGE.fly + CHARGE.gulp;
/** More pieces than this fold as one, so a page of eggs never drops frames. */
const MAX_PIECES = 48;

const middle = (r: DOMRect): { x: number; y: number } => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
const NS = 'http://www.w3.org/2000/svg';

/** Wraps each word of an element in its own span, leaving the answer box whole. */
function words(el: HTMLElement): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (const node of Array.from(el.childNodes)) {
    if (node instanceof HTMLElement) {
      if (node.classList.contains('mp-typed')) continue;
      out.push(...words(node));
    } else if (node.textContent?.trim()) {
      const parts = node.textContent.split(/(\s+)/).map((t) => {
        if (!t.trim()) return document.createTextNode(t);
        const s = document.createElement('span');
        s.className = 'ac-word';
        s.textContent = t;
        out.push(s);
        return s;
      });
      node.replaceWith(...parts);
    }
  }
  return out;
}

/**
 * Plays the fold and the flight. `stage` holds the ball, `to` is where it lands (viewport px).
 * The question is spent afterwards: the caller draws the next one.
 */
export function chargeShot(problem: Problem, card: HTMLElement, stage: HTMLElement, label: string, to: () => { x: number; y: number }): void {
  const style = foldFor(problem);
  const box = stage.getBoundingClientRect();
  const pic = card.querySelector<SVGSVGElement>('.mp-visual svg');
  const big = card.querySelector<HTMLElement>('.mp-big');
  const text = card.querySelector<HTMLElement>('.mp-text');
  const slot = card.querySelector('.vis-slot') ?? card.querySelector('.mp-typed:not(.sr-only)') ?? pic ?? big ?? card;
  const from = middle(slot.getBoundingClientRect());
  // Pieces may swing past the card's edge on their way.
  for (const el of [card, card.parentElement]) if (el) el.style.overflow = 'visible';

  // The answer pops where it is, then everything else folds into it.
  const { lock, fold, fly } = CHARGE;
  const main = pic ?? big;
  const fades = [text, pic ? big : null].filter((e): e is HTMLElement => !!e && e !== main);
  /** Each piece moves for 60% of the fold; the rest of the time staggers them. */
  const move = (el: Element, r: DOMRect, i: number, count: number, scale: number): void => {
    const c = middle(r);
    const { frames, wait } = MOVES[style]({ dx: (from.x - c.x) / scale, dy: (from.y - c.y) / scale, k: count > 1 ? i / (count - 1) : 0, odd: i % 2 === 1 });
    el.animate(frames, { duration: fold * 0.6, delay: lock + fold * 0.4 * wait, easing: 'cubic-bezier(.45,0,.75,.6)', fill: 'both' });
  };

  if (pic) {
    const scale = pic.getScreenCTM()?.a || 1;
    const kids = Array.from(pic.children);
    // A clock or a wheel turns as one, hands and all.
    if (kids.length > MAX_PIECES || style === 'whirl') {
      move(pic, pic.getBoundingClientRect(), 0, 1, 1);
    } else {
      // Measure first, then move: wrapping as we go would make the browser lay out every time.
      const rects = kids.map((kid) => kid.getBoundingClientRect());
      kids.forEach((kid, i) => {
        // Its own wrapper: some pieces already sit on a transform.
        const g = document.createElementNS(NS, 'g');
        g.setAttribute('class', style === 'drop' ? 'ac-piece ac-floor' : 'ac-piece');
        kid.replaceWith(g);
        g.append(kid);
        move(g, rects[i], i, kids.length, scale);
      });
    }
  } else {
    const pieces = words((big ?? text)!);
    const rects = pieces.map((w) => w.getBoundingClientRect());
    pieces.forEach((w, i) => move(w, rects[i], i, pieces.length, 1));
  }
  if (big || pic) for (const f of fades) f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay: lock, fill: 'forwards' });
  // The answer itself goes last, into the light.
  card.querySelector('.mp-typed:not(.sr-only)')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, delay: lock + fold - 160, fill: 'forwards' });

  // The ball of light carries the answer to the dragon along a high curve.
  const orb = document.createElement('div');
  orb.className = 'ac-orb';
  orb.setAttribute('aria-hidden', 'true');
  if (label.length <= 6) orb.textContent = label;
  stage.append(orb);
  orb.style.setProperty('--glow', GLOW[style]);
  const goal = to();
  const a = { x: from.x - box.left, y: from.y - box.top };
  const b = { x: goal.x - box.left, y: goal.y - box.top };
  const mid = { x: (a.x + b.x) / 2, y: Math.max(20, Math.min(a.y, b.y) - 40) };
  const at = (t: number): string => {
    const x = (1 - t) ** 2 * a.x + 2 * t * (1 - t) * mid.x + t * t * b.x;
    const y = (1 - t) ** 2 * a.y + 2 * t * (1 - t) * mid.y + t * t * b.y;
    return `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
  };
  orb.animate([{ transform: `${at(0)} scale(0)`, opacity: 0 }, { transform: `${at(0)} scale(1.25)`, opacity: 1, offset: 0.7 }, { transform: `${at(0)} scale(1)`, opacity: 1 }], { duration: 230, delay: lock + fold - 230, fill: 'both', easing: 'ease-out' });
  const flight = orb.animate(
    Array.from({ length: 13 }, (_, i) => ({ transform: `${at(i / 12)} scale(${(1 - 0.55 * (i / 12) ** 2).toFixed(2)})`, opacity: 1 })),
    { duration: fly, delay: lock + fold, easing: 'cubic-bezier(.45,.05,.7,.7)', fill: 'forwards' },
  );
  flight.onfinish = () => orb.remove();
}
