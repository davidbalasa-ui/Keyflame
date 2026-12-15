import { describe, expect, it } from 'vitest';
import { createProfile } from '../src/save/store';
import { rebuildFromHistory, alreadyRestored } from '../src/game/rebuild';
import type { ActivityRow } from '../src/net/classApi';
import { LESSONS } from '../src/content/lessons';

const row = (i: number, r: Partial<ActivityRow>): ActivityRow => ({
  kind: 'race', lesson: null, stars: null, wpm: 8, accuracy: 0.95, place: null, racers: null, touch: false,
  created_at: new Date(Date.UTC(2026, 10, 16 + Math.floor(i / 10), 15, i)).toISOString(), ...r,
});

function seeded(seed = 1): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

// A history shaped like a real family wing: 17 lessons and plenty of races over a week.
const history: ActivityRow[] = [];
LESSONS.slice(0, 17).forEach((l, i) => {
  history.push(row(i * 3, { kind: 'lesson', lesson: l.id, stars: 1 + (i % 3), wpm: 7 }));
  history.push(row(i * 3 + 1, { kind: 'race', wpm: 8, place: 2 }));
  history.push(row(i * 3 + 2, { kind: 'race', wpm: 9, place: 1 }));
});

describe('rebuildFromHistory', () => {
  it('brings back lesson stars, races, embers and dragons', () => {
    const p = createProfile('Lucky Ember');
    const before = { ...p.daily };
    const res = rebuildFromHistory(p, [...history].reverse(), 'QDKRGM', 1, seeded());
    expect(res.lessons).toBe(17);
    expect(res.races).toBe(34);
    expect(Object.keys(p.lessons)).toHaveLength(17);
    expect(p.lessons[LESSONS[2].id].stars).toBe(3);
    expect(p.totals.races).toBe(34);
    expect(p.embers).toBeGreaterThan(300);
    expect(res.embers).toBe(p.embers);
    expect(p.dragons.length).toBeGreaterThan(0);
    expect(res.hatched).toBeGreaterThan(0);
    // Played on other days: today's counters and streak stay as they were.
    expect(p.daily).toEqual(before);
    expect(p.streak).toBeUndefined();
    expect(p.totals.playDays).toBe(6);
    // Newest first, dated when they were played.
    expect(p.races[0].at).toBe(Date.parse(history.at(-1)!.created_at));
  });

  it('does not count a day the device already played as a new day', () => {
    const p = createProfile('Lucky Ember');
    const played = Date.parse(history[0].created_at);
    p.races.unshift({ ...(p.races[0] ?? {}), at: played } as (typeof p.races)[number]);
    const startDays = p.totals.playDays;
    rebuildFromHistory(p, history, 'QDKRGM', 1, seeded());
    expect(p.totals.playDays - startDays).toBe(5);
  });

  it('never adds the same history twice', () => {
    const p = createProfile('Lucky Ember');
    rebuildFromHistory(p, history, 'QDKRGM', 1, seeded());
    const embers = p.embers;
    expect(alreadyRestored(p, 'QDKRGM', 1)).toBe(true);
    const again = rebuildFromHistory(p, history, 'QDKRGM', 1, seeded());
    expect(again.lessons).toBe(0);
    expect(p.embers).toBe(embers);
  });

  it('adds onto a rider who already has progress, keeping the better stars', () => {
    const p = createProfile('Clever Ranger');
    p.lessons[LESSONS[0].id] = { stars: 3, bestWpm: 12, bestAccuracy: 1 };
    p.embers = 50;
    rebuildFromHistory(p, history, 'QDKRGM', 1, seeded());
    expect(p.lessons[LESSONS[0].id].stars).toBe(3);
    expect(p.embers).toBeGreaterThan(50);
  });
});
