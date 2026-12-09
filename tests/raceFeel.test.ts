import { describe, expect, it } from 'vitest';
import { LAST_STRETCH, PASS_HOLD_MS, PASS_MARGIN, PLACES_FROM_MS, PLACES_FROM_PROGRESS, placesOpen, PHOTO_FINISH, SURGE_FROM, SURGE_SIZE, SURGE_TO, closeFinish, finishTime, newPlaceTracker, ordinal, raceLine, rivalProgress, stepPlaces, surgeAt } from '../src/game/raceRules';
import { COURSES, SKIES, todaySky } from '../src/game/courses';
import { ghostProgress } from '../src/game/progress';
import { safeText } from '../src/content/safety';

describe('live place and overtakes', () => {
  it('the standing start is never counted as being passed', () => {
    const tr = newPlaceTracker(3);
    const first = stepPlaces(tr, 0, [0.02, 0.03, 0.01]);
    expect(first.passed).toEqual([]);
    expect(first.passedBy).toEqual([]);
    expect(first.place).toBe(4);
    expect(tr.passedBy).toBe(0);
  });

  it('counts a pass once, and only after getting clearly ahead', () => {
    const tr = newPlaceTracker(2);
    stepPlaces(tr, 0.1, [0.2, 0.05]);
    expect(tr.place).toBe(2);
    // Level with the leader: no flip, no flicker.
    expect(stepPlaces(tr, 0.3, [0.3, 0.1]).passed).toEqual([]);
    expect(stepPlaces(tr, 0.3 + PASS_MARGIN / 2, [0.3, 0.1]).place).toBe(2);
    const step = stepPlaces(tr, 0.32, [0.3, 0.1]);
    expect(step.passed).toEqual([0]);
    expect(step.place).toBe(1);
    // Still ahead on the next looks: the pass is not counted again.
    stepPlaces(tr, 0.33, [0.31, 0.1]);
    stepPlaces(tr, 0.331, [0.33, 0.1]);
    expect(tr.passes).toBe(1);
    expect(tr.latePasses).toBe(0);
  });

  it('with timed looks, one key that jumps ahead and falls back flips nothing', () => {
    const tr = newPlaceTracker(1);
    stepPlaces(tr, 0.1, [0.11], 0);
    // A key lands: ahead for a moment, then the rival glides past again.
    expect(stepPlaces(tr, 0.13, [0.115], 16).passed).toEqual([]);
    expect(stepPlaces(tr, 0.13, [0.14], 200).place).toBe(2);
    // Ahead again, and this time it holds: counted once, after the hold.
    expect(stepPlaces(tr, 0.17, [0.15], 300).passed).toEqual([]);
    expect(stepPlaces(tr, 0.2, [0.16], 300 + PASS_HOLD_MS - 1).passed).toEqual([]);
    expect(stepPlaces(tr, 0.2, [0.16], 300 + PASS_HOLD_MS).passed).toEqual([0]);
    expect(tr).toMatchObject({ passes: 1, passedBy: 0, place: 1 });
    // A rival crossing the line first counts at once.
    expect(stepPlaces(tr, 0.98, [1], 5000).passedBy).toEqual([0]);
  });

  it('places are not called until the race is a few seconds old and someone is under way', () => {
    expect(placesOpen(PLACES_FROM_MS - 1, 0.5, [0.5])).toBe(false);
    expect(placesOpen(PLACES_FROM_MS, PLACES_FROM_PROGRESS / 2, [0.01, 0.02])).toBe(false);
    expect(placesOpen(PLACES_FROM_MS, 0.01, [PLACES_FROM_PROGRESS])).toBe(true);
    expect(placesOpen(PLACES_FROM_MS + 1, PLACES_FROM_PROGRESS, [])).toBe(true);
  });

  it('counts being passed, and passes in the last stretch', () => {
    const tr = newPlaceTracker(1);
    stepPlaces(tr, 0.5, [0.4]);
    expect(stepPlaces(tr, 0.5, [0.52]).passedBy).toEqual([0]);
    expect(tr.place).toBe(2);
    expect(stepPlaces(tr, LAST_STRETCH + 0.1, [0.8]).passed).toEqual([0]);
    expect(tr).toMatchObject({ passes: 1, latePasses: 1, passedBy: 1, place: 1 });
  });

  it('a dragon already over the line stays ahead, so the chip agrees with the results', () => {
    const tr = newPlaceTracker(2);
    stepPlaces(tr, 0.9, [0.95, 0.5]);
    stepPlaces(tr, 0.97, [1, 0.6]);
    expect(stepPlaces(tr, 1, [1, 0.7]).place).toBe(2);
    expect(tr.passes).toBe(0);
  });

  it('names places', () => {
    expect([1, 2, 3, 4, 9].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '9th']);
  });
});

describe('the rival surge is drama, never an advantage', () => {
  it('is a bounded bump that is zero outside its window', () => {
    for (let b = 0; b <= 1.0001; b += 0.001) {
      const x = surgeAt(b);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(SURGE_SIZE + 1e-12);
      if (b <= SURGE_FROM || b >= SURGE_TO) expect(x).toBe(0);
    }
    expect(surgeAt((SURGE_FROM + SURGE_TO) / 2)).toBeCloseTo(SURGE_SIZE, 6);
  });

  it('never changes when the rival crosses the line, on any course or text length', () => {
    for (const c of COURSES) {
      for (const len of [40, 90, 260]) {
        const done = finishTime(c.rival.wpm, len);
        expect(rivalProgress(c.rival.wpm, done * 0.999, len)).toBeLessThan(1);
        expect(rivalProgress(c.rival.wpm, done, len)).toBe(1);
        // From the end of the surge to the line the rival is exactly where its speed puts it.
        for (const share of [SURGE_TO, 0.8, 0.95]) expect(rivalProgress(c.rival.wpm, done * share, len)).toBeCloseTo(ghostProgress(c.rival.wpm, done * share, len), 9);
        // And it never flies backwards while easing off.
        let last = 0;
        for (let ms = 0; ms <= done; ms += done / 500) {
          const at = rivalProgress(c.rival.wpm, ms, len);
          expect(at).toBeGreaterThanOrEqual(last);
          last = at;
        }
      }
    }
  });
});

describe('photo finish', () => {
  const others = [{ name: 'Cinderfang', ms: 30000 }, { name: 'Quillspark', ms: 41000 }];
  it('names the nearest racer and the gap in words', () => {
    expect(closeFinish(29800, others)).toEqual({ name: 'Cinderfang', won: true, words: 'by a whisker' });
    expect(closeFinish(30400, others)).toEqual({ name: 'Cinderfang', won: false, words: 'by a wingtip' });
    expect(closeFinish(40000, others)).toMatchObject({ name: 'Quillspark', won: true, words: 'by a tail' });
  });
  it('says nothing when nobody was close', () => {
    expect(closeFinish(35000, others)).toBeNull();
    expect(closeFinish(30000 * (1 + PHOTO_FINISH) + 50, [others[0]])).toBeNull();
    expect(closeFinish(20000, [])).toBeNull();
  });
});

describe('the one line on the results', () => {
  const quiet = { latePasses: 0, passes: 0, bestStreak: 4, dashes: 0, early: false };
  it('says the most exciting true thing', () => {
    expect(raceLine({ ...quiet, latePasses: 2, passes: 3, bestStreak: 40 })).toBe('You passed 2 dragons in the last stretch.');
    expect(raceLine({ ...quiet, latePasses: 1 })).toBe('You passed 1 dragon in the last stretch.');
    expect(raceLine({ ...quiet, bestStreak: 31, passes: 1 })).toBe('Clean for 31 keys in a row.');
    expect(raceLine({ ...quiet, dashes: 2, early: true })).toBe('2 flame dashes flew you over the line early.');
    expect(raceLine({ ...quiet, passes: 1 })).toBe('You passed 1 dragon on the way.');
    expect(raceLine({ ...quiet, dashes: 1 })).toBe('Clean typing lit 1 flame dash.');
    expect(raceLine({ ...quiet, bestStreak: 12 })).toBe('Clean for 12 keys in a row.');
  });
  it('always has something kind and true, and never claims what did not happen', () => {
    const line = raceLine(quiet);
    expect(line.length).toBeGreaterThan(10);
    expect(line).not.toMatch(/passed|dash|in a row/);
    for (const s of [quiet, { ...quiet, bestStreak: 99 }, { ...quiet, latePasses: 3 }]) expect(raceLine(s).length).toBeLessThanOrEqual(60);
  });
});

describe('rival lines and today\'s sky', () => {
  it('every rival has three short, kid-safe lines, and the last one is kind', () => {
    for (const c of COURSES) {
      const l = c.rival.lines;
      for (const text of [l.passed, l.surge, l.after]) {
        expect(text.length, text).toBeLessThanOrEqual(24);
        expect(safeText(text), text).toBe(text);
      }
      expect(l.passed.length).toBeLessThanOrEqual(8);
      expect(l.after).toMatch(/Again\?|One more\?/);
    }
  });
  it('picks one of eight skies by the date, the same all day, and shows them all', () => {
    const seen = new Set<string>();
    for (let d = 1; d <= 8; d++) seen.add(todaySky(new Date(2026, 11, d, 9)));
    expect(seen.size).toBe(SKIES.length);
    expect(todaySky(new Date(2026, 11, 8, 0, 1))).toBe(todaySky(new Date(2026, 11, 8, 23, 59)));
    expect(todaySky(new Date(2026, 11, 8))).not.toBe(todaySky(new Date(2026, 11, 9)));
  });
});

describe('reward cards on the results', () => {
  it('shows embers, the one best thing and the egg, and folds the rest away', async () => {
    const { pickRewards, MAX_REWARDS } = await import('../src/ui/celebrate');
    type R = { id: string; slot?: 'egg'; rank?: number };
    const embers: R = { id: 'embers' };
    const egg: R = { id: 'egg', slot: 'egg', rank: 1 };
    const crown: R = { id: 'crown', rank: 9 };
    const faster: R = { id: 'faster', rank: 4 };
    const medal: R = { id: 'medal', rank: 6 };
    const few = [embers, egg, faster];
    expect(pickRewards(few)).toEqual({ shown: few, more: [] });
    const out = pickRewards([embers, crown, egg, faster, medal]);
    expect(out.shown.map((r) => r.id)).toEqual(['embers', 'crown', 'egg']);
    expect(out.more.map((r) => r.id)).toEqual(['faster', 'medal']);
    // No egg card: the two biggest moments take the places. Nothing is ever dropped.
    const noEgg = pickRewards([embers, faster, medal, crown]);
    expect(noEgg.shown.map((r) => r.id)).toEqual(['embers', 'medal', 'crown']);
    expect(noEgg.shown.length + noEgg.more.length).toBe(4);
    expect(noEgg.shown.length).toBe(MAX_REWARDS);
  });
});
