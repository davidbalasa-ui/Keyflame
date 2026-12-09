import { describe, expect, it } from 'vitest';
import { TALK_PROMPTS } from '../src/content/talkPrompts';
import { weekLine, weekSummary } from '../src/game/weekSummary';
import { isSafeText } from '../src/content/safety';
import type { Profile } from '../src/save/store';

describe('this week for grown-ups', () => {
  it('has about 40 short talk prompts, no repeats, none about scores or other kids', () => {
    expect(TALK_PROMPTS.length).toBeGreaterThanOrEqual(36);
    expect(new Set(TALK_PROMPTS).size).toBe(TALK_PROMPTS.length);
    for (const t of TALK_PROMPTS) {
      expect(t.length, t).toBeLessThanOrEqual(80);
      expect(isSafeText(t), t).toBe(true);
      expect(t, t).not.toMatch(/score|rank|best in|than your|friends|class(mates)?\b|win|lose|fast(er|est)/i);
    }
  });

  it('adds the last 7 days only', () => {
    const p = {
      days: [
        { d: '2026-11-20', math: { secs: 6000, n: 10 } },
        { d: '2026-11-29', math: { secs: 600, n: 10 }, typing: { secs: 120, n: 1 } },
        { d: '2026-12-04', spelling: { secs: 300, n: 5 } },
      ],
      math: { log: {}, skills: { a: { s: 100, best: 100, n: 10, right: 10, last: '2026-12-03', mastered: '2026-12-03' }, b: { s: 40, best: 40, n: 4, right: 2, last: '2026-11-01' } } },
      spelling: { log: { cat: { b: 2, d: '2026-12-09' }, dog: { b: 1, d: '2026-12-05' } } },
    } as unknown as Profile;
    const w = weekSummary(p, '2026-12-04');
    expect(w.minutes).toEqual({ typing: 2, math: 10, spelling: 5 });
    expect(w.days).toBe(2);
    expect(w.practised).toBe(1);
    expect(w.mastered).toEqual(['a']);
    expect(w.wordsKnown).toBe(1);
    expect(TALK_PROMPTS).toContain(w.prompt);
  });

  it('never says nothing was played after a short visit', () => {
    const p = { days: [{ d: '2026-12-08', typing: { secs: 20, n: 1 }, math: { secs: 25, n: 1 } }] } as unknown as Profile;
    const w = weekSummary(p, '2026-12-08');
    expect(w.days).toBe(1);
    expect(weekLine(w)).toBe('Under a minute · on 1 day');
    expect(weekLine(weekSummary({ days: [] } as unknown as Profile, '2026-12-08'))).toBe('Nothing played yet this week.');
    const long = { days: [{ d: '2026-12-07', typing: { secs: 700, n: 3 } }, { d: '2026-12-08', math: { secs: 200, n: 1 }, spelling: { secs: 10, n: 1 } }] } as unknown as Profile;
    expect(weekLine(weekSummary(long, '2026-12-08'))).toBe('12 min typing · 3 min math · on 2 days');
  });
});
