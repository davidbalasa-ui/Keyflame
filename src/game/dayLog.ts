// A small per-day log of practice on this device: seconds and answers by mode, kept 60 days.
// It feeds the grown-ups' "This week" and then-vs-now, and never leaves the device.

import type { Profile } from '../save/store';

export type DayMode = 'typing' | 'math' | 'spelling';
export interface DayEntry {
  /** Day, YYYY-MM-DD (device time). */
  d: string;
  typing?: { secs: number; n: number };
  math?: { secs: number; n: number };
  spelling?: { secs: number; n: number };
}

export const DAY_LOG_DAYS = 60;
/** One round never adds more than an hour, so a tab left open doesn't inflate time. */
const MAX_ROUND_SECS = 3600;

export function noteDay(p: Profile, mode: DayMode, secs: number, answered: number, day: string): void {
  const log = (p.days ??= []);
  let e = log.find((x) => x.d === day);
  if (!e) {
    e = { d: day };
    log.push(e);
    log.sort((a, b) => a.d.localeCompare(b.d));
    while (log.length > DAY_LOG_DAYS) log.shift();
  }
  const m = (e[mode] ??= { secs: 0, n: 0 });
  m.secs += Math.max(0, Math.min(MAX_ROUND_SECS, Math.round(secs)));
  m.n += Math.max(0, Math.round(answered));
}
