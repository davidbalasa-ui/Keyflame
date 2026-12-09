import { describe, expect, it } from 'vitest';
import { BOX_DAYS, addDays, isDue, levelStats, noteAnswer, pickRound, type DrillLog } from '../src/game/drill';
import { DRILL_PAY, drillPoints, recordDrill } from '../src/game/progress';
import { MAX_GROWTH, growthLevel, growthProgress, pointsFor, toNextGrowth } from '../src/game/dragonGrowth';
import { createProfile, normalizeProfile } from '../src/save/store';

const seq = (vals: number[]) => {
  let i = 0;
  return () => vals[i++ % vals.length];
};

describe('drill boxes', () => {
  it('adds days across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('moves up a box on a first-try answer and back to 0 on a miss', () => {
    const log: DrillLog = {};
    expect(noteAnswer(log, 'a', true, '2026-12-02')).toEqual({ b: 1, d: '2026-12-03' });
    expect(noteAnswer(log, 'a', true, '2026-12-03')).toEqual({ b: 2, d: addDays('2026-12-03', BOX_DAYS[2]) });
    expect(noteAnswer(log, 'a', false, '2026-12-06')).toEqual({ b: 0, d: '2026-12-06' });
    for (let n = 0; n < 10; n++) noteAnswer(log, 'a', true, '2026-12-06');
    expect(log.a.b).toBe(BOX_DAYS.length - 1);
  });

  it('knows when an item is due', () => {
    expect(isDue({ b: 1, d: '2026-12-02' }, '2026-12-02')).toBe(true);
    expect(isDue({ b: 1, d: '2026-12-03' }, '2026-12-02')).toBe(false);
    expect(isDue(undefined, '2026-12-02')).toBe(false);
  });

  it('counts seen and known shares', () => {
    const log: DrillLog = { a: { b: 1, d: 'x' }, b: { b: 3, d: 'x' } };
    expect(levelStats(log, ['a', 'b', 'c', 'd'])).toEqual({ seen: 0.5, known: 0.25 });
    expect(levelStats(log, [])).toEqual({ seen: 0, known: 0 });
  });
});

describe('picking a round', () => {
  const ids = Array.from({ length: 30 }, (_, i) => `f${i}`);

  it('is the right size with no repeats when the level is big enough', () => {
    const round = pickRound({}, ids, 10, { rand: Math.random, day: '2026-12-02' });
    expect(round).toHaveLength(10);
    expect(new Set(round).size).toBe(10);
  });

  it('puts every due item in first, then only a few new ones', () => {
    const log: DrillLog = {};
    for (let i = 0; i < 5; i++) log[ids[i]] = { b: 0, d: '2026-12-01' };
    for (let i = 5; i < 20; i++) log[ids[i]] = { b: 3, d: '2026-12-20' };
    const round = pickRound(log, ids, 10, { fresh: 3, day: '2026-12-02', rand: seq([0.1, 0.7, 0.4, 0.9]) });
    for (let i = 0; i < 5; i++) expect(round).toContain(ids[i]);
    expect(round.filter((id) => !log[id])).toHaveLength(3);
  });

  it('repeats items to fill a small level', () => {
    expect(pickRound({}, ['a', 'b', 'c'], 10, { day: '2026-12-02' })).toHaveLength(10);
  });
});

describe('recordDrill', () => {
  const withDragon = () => {
    const p = createProfile('Brave Comet');
    p.dragons.push({ id: 'd1', tribe: 'emberback', palette: 0, name: 'Blaze', xp: 0, hatchedAt: 0 });
    p.activeDragonId = 'd1';
    p.nest = { tribe: 'frostspine', warmth: 0, seed: 1 } as typeof p.nest;
    return p;
  };

  it('gives math Strength and spelling Power to the dragon, and embers to the rider', () => {
    const p = withDragon();
    const embers = p.embers;
    const r = recordDrill(p, { mode: 'math', firstTry: 8, retry: 2, durationMs: 90000 });
    expect(r.points).toBe(drillPoints(8, 2));
    expect(p.dragons[0].might).toBe(r.points);
    expect(r.embers).toBe(DRILL_PAY.embersBase + 8);
    expect(p.embers).toBe(embers + r.embers);
    expect(p.math?.rounds).toBe(1);
    recordDrill(p, { mode: 'spelling', firstTry: 3, retry: 0, durationMs: 60000 });
    expect(p.dragons[0].spark).toBe(drillPoints(3, 0));
    expect(p.spelling?.rounds).toBe(1);
  });

  it('never warms the egg: eggs stay typing\'s job', () => {
    const p = withDragon();
    recordDrill(p, { mode: 'math', firstTry: 10, retry: 0, durationMs: 60000 });
    expect(p.nest!.warmth).toBe(0);
    expect(p.dragons[0].xp).toBe(0);
  });

  it('banks points before the first dragon and gives them to it later', () => {
    const p = createProfile('Brave Comet');
    const r = recordDrill(p, { mode: 'math', firstTry: 5, retry: 0, durationMs: 60000 });
    expect(r.dragonId).toBeNull();
    expect(p.math!.bank).toBe(drillPoints(5, 0));
    p.dragons.push({ id: 'd1', tribe: 'emberback', palette: 0, name: 'Blaze', xp: 0, hatchedAt: 0 });
    p.activeDragonId = 'd1';
    recordDrill(p, { mode: 'math', firstTry: 1, retry: 0, durationMs: 60000 });
    expect(p.dragons[0].might).toBe(drillPoints(6, 0));
    expect(p.math!.bank).toBe(0);
  });

  it('reports a level up', () => {
    const p = withDragon();
    p.dragons[0].might = 95;
    const r = recordDrill(p, { mode: 'math', firstTry: 1, retry: 0, durationMs: 1000 });
    expect(r.levelBefore).toBe(0);
    expect(r.levelAfter).toBe(1);
  });

  it('leaves typing records and the daily flight alone', () => {
    const p = createProfile('Brave Comet');
    const before = { daily: { ...p.daily }, races: p.totals.races, lessons: p.totals.lessons, correct: p.totals.correctKeys, best: p.totals.bestWpm };
    recordDrill(p, { mode: 'math', firstTry: 10, retry: 0, durationMs: 60000 });
    expect(p.daily.races).toBe(before.daily.races);
    expect(p.daily.lessons).toBe(before.daily.lessons);
    expect(p.totals.races).toBe(before.races);
    expect(p.totals.lessons).toBe(before.lessons);
    expect(p.totals.correctKeys).toBe(before.correct);
    expect(p.totals.bestWpm).toBe(before.best);
  });

  it('keeps math and spelling progress through a save round trip, and old saves load without them', () => {
    const p = createProfile('Brave Comet');
    recordDrill(p, { mode: 'math', firstTry: 1, retry: 0, durationMs: 1000 });
    p.math!.log['2+3'] = { b: 2, d: '2026-12-05' };
    const back = normalizeProfile(JSON.parse(JSON.stringify(p)))!;
    expect(back.math).toEqual(p.math);
    const old = JSON.parse(JSON.stringify(createProfile('Old Rider')));
    delete old.math;
    expect(normalizeProfile(old)!.math).toBeUndefined();
  });
});

describe('dragon growth levels', () => {
  it('needs 100, then 200 more, then 300 more', () => {
    expect(growthLevel(0)).toBe(0);
    expect(toNextGrowth(0)).toBe(100);
    expect(toNextGrowth(140)).toBe(160);
    expect(toNextGrowth(pointsFor(MAX_GROWTH))).toBeNull();
    expect(growthLevel(99)).toBe(0);
    expect(growthLevel(100)).toBe(1);
    expect(growthLevel(299)).toBe(1);
    expect(growthLevel(300)).toBe(2);
    expect(pointsFor(3)).toBe(600);
    expect(growthLevel(10 ** 9)).toBe(MAX_GROWTH);
    expect(growthProgress(150)).toBeCloseTo(0.25);
    expect(growthProgress(10 ** 9)).toBe(1);
  });
});
