// Spaced practice shared by Math and Spelling: each item sits in a box. Right on the first
// try moves it up a box and it comes back later; a miss drops it to box 0 so it comes back
// soon. Pure functions on plain records so they are easy to test.

import { today } from '../save/store';

/** Days until an item in each box is due again. */
export const BOX_DAYS = [0, 1, 3, 7, 16, 30];
/** Box an item must reach to count as known on the level picker. */
export const KNOWN_BOX = 2;

export interface DrillItem {
  /** Box 0 to 5. */
  b: number;
  /** Day (YYYY-MM-DD) it is due again. */
  d: string;
}

export type DrillLog = Record<string, DrillItem>;

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return today(new Date(y, m - 1, d + n));
}

/** Moves an item after an answer: up a box when right first try, back to box 0 after a miss. */
export function noteAnswer(log: DrillLog, id: string, firstTry: boolean, day = today()): DrillItem {
  const prev = log[id];
  const b = firstTry ? Math.min(BOX_DAYS.length - 1, (prev?.b ?? 0) + 1) : 0;
  const item = { b, d: addDays(day, firstTry ? BOX_DAYS[b] : 0) };
  log[id] = item;
  return item;
}

export const isDue = (item: DrillItem | undefined, day = today()): boolean => !!item && item.d <= day;

/** Share of a level's items seen right at least once (box 1+), and known (box 2+). */
export function levelStats(log: DrillLog, ids: string[]): { seen: number; known: number } {
  if (!ids.length) return { seen: 0, known: 0 };
  let seen = 0;
  let known = 0;
  for (const id of ids) {
    const b = log[id]?.b ?? 0;
    if (b >= 1) seen++;
    if (b >= KNOWN_BOX) known++;
  }
  return { seen: seen / ids.length, known: known / ids.length };
}

function shuffle<T>(list: T[], rand: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Picks a round from one level: due items first (lowest box first), then up to `fresh`
 * never-seen items, then items not yet due to fill it. The order is mixed so a missed
 * item doesn't always come first.
 */
export function pickRound(log: DrillLog, ids: string[], size: number, opts: { fresh?: number; rand?: () => number; day?: string } = {}): string[] {
  const rand = opts.rand ?? Math.random;
  const day = opts.day ?? today();
  const fresh = opts.fresh ?? 4;
  const due = shuffle(ids.filter((id) => isDue(log[id], day)), rand).sort((a, b) => log[a].b - log[b].b);
  const unseen = shuffle(ids.filter((id) => !log[id]), rand);
  const later = shuffle(ids.filter((id) => log[id] && !isDue(log[id], day)), rand).sort((a, b) => log[a].d.localeCompare(log[b].d));
  const out: string[] = [];
  const take = (from: string[], n: number): void => {
    for (const id of from) {
      if (out.length >= size || n <= 0) return;
      if (out.includes(id)) continue;
      out.push(id);
      n--;
    }
  };
  take(due, size);
  take(unseen, Math.max(fresh, size - out.length - later.length));
  take(later, size);
  take(unseen, size);
  // A small level repeats items to fill the round.
  while (out.length < size && ids.length) out.push(ids[Math.floor(rand() * ids.length)]);
  return shuffle(out, rand);
}
