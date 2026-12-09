import { describe, expect, it } from 'vitest';
import {
  CODE_LETTERS, MAX_QUICK_RACERS, classRaceText, classRiderName, estimateProgress, isClassCode, newRace, normalizeCode, placeFor, quickRacers, raceHost, spacedCode,
  teacherRacers, tickEvery, waitingRiders, type Member, attendance, rematchRacers, bigScreenGrid, rankBoard, isBoardMode, BOARD_MODES,
} from '../src/game/classroom';
import { isSafeText } from '../src/content/safety';
import { typableOnTouch } from '../src/content/keyboard';

const member = (id: string, since: number, extra: Partial<Member> = {}): Member => ({ id, name: 'Brave Comet', look: null, role: 'rider', status: 'waiting', touch: true, since, ...extra });

describe('class codes', () => {
  it('normalizes what kids type', () => {
    expect(normalizeCode(' bxt-krp ')).toBe('BXTKRP');
    expect(normalizeCode('bxt krp zz')).toBe('BXTKRP');
    expect(isClassCode('BXTKRP')).toBe(true);
    expect(isClassCode('BXTKR')).toBe(false);
    expect(isClassCode('BATKRP')).toBe(false);
    expect(spacedCode('BXTKRP')).toBe('BXT KRP');
  });

  it('uses no vowels, so a code never spells a word', () => {
    expect(CODE_LETTERS).not.toMatch(/[AEIOUY]/);
    expect(CODE_LETTERS).toHaveLength(20);
  });
});

describe('rider names in class', () => {
  it('passes preset names and hides anything else', () => {
    expect(classRiderName('Brave Comet')).toBe('Brave Comet');
    expect(classRiderName('  Swift   Ember ')).toBe('Swift Ember');
    expect(classRiderName('Jane Smith')).toBe('Rider');
    expect(classRiderName('Brave Comet Extra')).toBe('Rider');
    expect(classRiderName('')).toBe('Rider');
  });
});

describe('starting races', () => {
  it('lets the rider who waited longest host, so all devices agree', () => {
    const a = member('b', 200);
    const b = member('a', 100);
    const c = member('c', 100);
    expect(raceHost([a, b, c])?.id).toBe('a');
    expect(raceHost([c, a])?.id).toBe('c');
    expect(raceHost([])).toBeNull();
  });

  it('only counts ready riders, and caps quick races', () => {
    const all = [member('t', 1, { role: 'teacher' }), member('l', 2, { status: 'lobby' }), ...Array.from({ length: 9 }, (_, i) => member(`w${i}`, 10 + i))];
    expect(waitingRiders(all)).toHaveLength(9);
    expect(quickRacers(waitingRiders(all)).map((m) => m.id)).toEqual(['w0', 'w1', 'w2', 'w3', 'w4', 'w5'].slice(0, MAX_QUICK_RACERS));
    expect(teacherRacers([...all, member('r', 3, { status: 'racing' })]).map((m) => m.id)).not.toContain('r');
    expect(teacherRacers([...all, member('d', 4, { status: 'done' })]).map((m) => m.id)).not.toContain('d');
    expect(teacherRacers(all).map((m) => m.id)).not.toContain('t');
  });

  it('gives everyone the same short, safe, tap-keyboard text', () => {
    let seed = 1;
    const rand = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 300; i++) {
      const race = newRace([member('a', 1), member('b', 2)], rand);
      expect(race.racers).toEqual(['a', 'b']);
      expect(isSafeText(race.text)).toBe(true);
      expect([...race.text].every(typableOnTouch)).toBe(true);
      expect(race.text.split(/\s+/).length).toBeLessThanOrEqual(20);
    }
  });
});

describe('places and progress', () => {
  it('ranks by finish time, ignoring riders still flying', () => {
    expect(placeFor(5000, [])).toBe(1);
    expect(placeFor(5000, [4000, null, 6000])).toBe(2);
    expect(placeFor(5000, [1000, 2000])).toBe(3);
  });

  it('keeps a classmate flying between updates without passing the line early', () => {
    const tick = { progress: 0.5, ms: 10000, at: 1000 };
    expect(estimateProgress(null, 5000, false)).toBe(0);
    expect(estimateProgress(tick, 1000, false)).toBe(0.5);
    expect(estimateProgress(tick, 2000, false)).toBeCloseTo(0.55);
    expect(estimateProgress(tick, 60000, false)).toBeLessThan(1);
    expect(estimateProgress(tick, 60000, true)).toBe(1);
  });

  it('sends less often in big races', () => {
    expect(tickEvery(2)).toBe(1000);
    expect(tickEvery(25)).toBeGreaterThan(5000);
  });
});

describe('class race text for each rider', () => {
  const race = { raceId: 'abc123', text: 'Komodo dragons are the biggest lizards in the world. They smell with their tongues.', factId: 'f1' };
  const homeRow = new Set('asdfghjkl;'.split(''));

  it('gives riders who know every letter the fact, in lowercase until capitals are learned', () => {
    expect(classRaceText(race, new Set(), true, true)).toEqual({ text: race.text, factId: 'f1' });
    expect(classRaceText(race, new Set(), true, false).text).toBe(race.text.toLowerCase());
  });

  it('gives beginners only their letters, the same text for classmates at the same lesson', () => {
    const a = classRaceText(race, homeRow, false, false);
    expect(a.factId).toBeNull();
    expect([...a.text].every((c) => c === ' ' || homeRow.has(c))).toBe(true);
    expect(classRaceText(race, new Set(homeRow), false, false).text).toBe(a.text);
    expect(classRaceText({ ...race, raceId: 'zzz999' }, homeRow, false, false).text).not.toBe(a.text);
  });

  it('keeps a classmate flying until just past their next update in a big race', () => {
    const tick = { progress: 0.2, ms: 10000, at: 0 };
    // 30 racers send about every 15 s; the dragon keeps moving instead of stopping at 3 s.
    expect(estimateProgress(tick, 12000, false, tickEvery(30))).toBeGreaterThan(estimateProgress(tick, 3000, false, tickEvery(30)));
    expect(estimateProgress(tick, 12000, false, 1000)).toBeCloseTo(estimateProgress(tick, 3000, false, 1000));
  });
});

describe('teacher live view', () => {
  const m = (id: string, status: Member['status'], badge?: number, role: Member['role'] = 'rider'): Member => ({ id, name: 'Brave Comet', look: null, role, status, touch: false, since: 1, ...(badge ? { badge } : {}) });
  it('counts who is here against the list', () => {
    const members = [m('t', 'lobby', undefined, 'teacher'), m('a', 'lobby', 2), m('b', 'lobby', 2), m('c', 'waiting', 5)];
    expect(attendance([1, 2, 3, 5], members)).toEqual({ here: 2, total: 4, absent: [1, 3] });
    // Riders who aren't on the list (no badge sent, or a badge with no name) still count.
    expect(attendance([1], [m('a', 'lobby', 9), m('b', 'lobby')])).toEqual({ here: 2, total: 3, absent: [1] });
    expect(attendance([], [m('a', 'lobby', 1)])).toEqual({ here: 1, total: 1, absent: [] });
  });
  it('takes riders on the results screen into a rematch', () => {
    const members = [m('t', 'lobby', undefined, 'teacher'), m('a', 'done', 1), m('b', 'lobby', 2), m('c', 'racing', 3)];
    expect(rematchRacers(members).map((x) => x.id)).toEqual(['a', 'b']);
  });
});

describe('big screen lanes', () => {
  it('uses one column for a small race and two for a whole class', () => {
    expect(bigScreenGrid(0)).toEqual({ cols: 1, rows: 1 });
    expect(bigScreenGrid(1)).toEqual({ cols: 1, rows: 1 });
    expect(bigScreenGrid(10)).toEqual({ cols: 1, rows: 10 });
    expect(bigScreenGrid(11)).toEqual({ cols: 2, rows: 6 });
    expect(bigScreenGrid(30)).toEqual({ cols: 2, rows: 15 });
  });
  it('never needs more than 15 rows up to 45 racers', () => {
    for (let n = 1; n <= 45; n++) {
      const g = bigScreenGrid(n);
      expect(g.rows).toBeLessThanOrEqual(15);
      expect(g.cols * g.rows).toBeGreaterThanOrEqual(n);
    }
  });
});

describe('class board modes', () => {
  const rows = [
    { badge: 1, rider: 'Brave Comet', best_wpm: 40, races: 2 },
    { badge: 2, rider: 'Swift Ember', best_wpm: 22, races: 9 },
    { badge: 3, rider: 'Lucky Scout', best_wpm: 31, races: 9 },
    { badge: null, rider: 'Quiet Spark', best_wpm: 35, races: 1 },
  ];
  const speeds = [
    { badge: 1, recent_wpm: 38, prev_wpm: 39 },
    { badge: 2, recent_wpm: 21.6, prev_wpm: 14 },
    { badge: 3, recent_wpm: 30, prev_wpm: 28 },
    { badge: 9, recent_wpm: 50, prev_wpm: 10 },
  ];
  it('has three modes and knows a stored one', () => {
    expect(BOARD_MODES.map(([m]) => m)).toEqual(['fastest', 'improved', 'races']);
    expect(isBoardMode('improved')).toBe(true);
    expect(isBoardMode('slowest')).toBe(false);
    expect(isBoardMode(null)).toBe(false);
  });
  it('Fastest ranks by best speed', () => {
    expect(rankBoard(rows, 'fastest').map((r) => r.badge)).toEqual([1, null, 3, 2]);
  });
  it('Most races ranks by races, then speed', () => {
    expect(rankBoard(rows, 'races').map((r) => r.badge)).toEqual([3, 2, 1, null]);
  });
  it('Most improved lists only riders who got faster, biggest gain first', () => {
    const out = rankBoard(rows, 'improved', speeds);
    expect(out.map((r) => [r.badge, r.gain])).toEqual([[2, 8], [3, 2]]);
  });
  it('Most improved is empty without earlier speeds, and never shows a loss', () => {
    expect(rankBoard(rows, 'improved')).toEqual([]);
    expect(rankBoard(rows, 'improved', [{ badge: 1, recent_wpm: 30, prev_wpm: null }, { badge: 2, recent_wpm: 10, prev_wpm: 20 }])).toEqual([]);
  });
  it('does not change the rows it was given', () => {
    const before = JSON.stringify(rows);
    rankBoard(rows, 'races');
    expect(JSON.stringify(rows)).toBe(before);
  });
});
