// "This week" for grown-ups, from what this device already keeps: minutes per mode from the day
// log, math skills practised and mastered in the last 7 days, spelling words known, and one
// question to talk about. Nothing here leaves the device.

import { TALK_PROMPTS } from '../content/talkPrompts';
import type { Profile } from '../save/store';
import { addDays } from './drill';

export interface WeekSummary {
  minutes: { typing: number; math: number; spelling: number };
  /** Days with any play at all, even a few seconds that round to 0 minutes. */
  days: number;
  practised: number;
  mastered: string[];
  wordsKnown: number;
  prompt: string;
}

const KNOWN = 2;

/** "12 min typing · 3 min math · on 2 days"; a short visit reads "Under a minute", never "nothing". */
export function weekLine(w: WeekSummary): string {
  const parts = (['typing', 'math', 'spelling'] as const).filter((k) => w.minutes[k]).map((k) => `${w.minutes[k]} min ${k}`);
  if (!w.days) return 'Nothing played yet this week.';
  return `${parts.length ? parts.join(' · ') : 'Under a minute'} · on ${w.days} day${w.days === 1 ? '' : 's'}`;
}

export function weekSummary(p: Profile, today: string): WeekSummary {
  const from = addDays(today, -6);
  const inWeek = (d: string | undefined): boolean => !!d && d >= from && d <= today;
  const days = (p.days ?? []).filter((e) => inWeek(e.d));
  const mins = (k: 'typing' | 'math' | 'spelling'): number => Math.round(days.reduce((a, e) => a + (e[k]?.secs ?? 0), 0) / 60);
  const skills = Object.entries(p.math?.skills ?? {});
  const week = Math.floor(Date.parse(today) / (7 * 864e5));
  return {
    minutes: { typing: mins('typing'), math: mins('math'), spelling: mins('spelling') },
    days: days.filter((e) => (e.typing?.secs ?? 0) + (e.math?.secs ?? 0) + (e.spelling?.secs ?? 0) > 0).length,
    practised: skills.filter(([, r]) => inWeek(r.last)).length,
    mastered: skills.filter(([, r]) => inWeek(r.mastered)).map(([id]) => id),
    wordsKnown: Object.values(p.spelling?.log ?? {}).filter((e) => e.b >= KNOWN).length,
    prompt: TALK_PROMPTS[((week % TALK_PROMPTS.length) + TALK_PROMPTS.length) % TALK_PROMPTS.length],
  };
}
