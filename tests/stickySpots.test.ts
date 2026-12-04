import { describe, expect, it } from 'vitest';
import { SKILLS } from '../src/game/mathSkills/catalog';
import { GEN_VERSION, buildProblem, mulberry32 } from '../src/game/mathSeed';
import { cleanGiven, isSticky, needsHand, noteSticky, prune, rankSpots, stickyRows, type StickyMap } from '../src/game/stickySpots';
import { givenText } from '../src/ui/teacherSticky';

const DAY = 864e5;
const sample = (seed: number) => ({ seed, lv: 1 as const, story: false, gv: GEN_VERSION, given: '7' });

describe('seeded problems', () => {
  it('builds the very same question from the same seed, for every skill and level', () => {
    for (const s of SKILLS) {
      for (const lv of [0, 1, 2] as const) {
        for (const seed of [1, 99, 4294967295]) {
          const a = buildProblem(s.id, lv, seed, true, { name: 'Ember', tribe: 'emberback' });
          const b = buildProblem(s.id, lv, seed, a!.story, null);
          expect(b!.story).toBe(a!.story);
          expect(JSON.stringify(b!.problem.answer)).toBe(JSON.stringify(a!.problem.answer));
          expect(b!.problem.big).toBe(a!.problem.big);
          expect(b!.problem.steps.length).toBe(a!.problem.steps.length);
        }
      }
    }
  });

  it('rebuilds plain problems the same with stories on or off', () => {
    for (const s of SKILLS.slice(0, 40)) {
      for (let seed = 1; seed < 40; seed++) {
        const a = buildProblem(s.id, 1, seed, true, null)!;
        if (a.story) continue;
        expect(buildProblem(s.id, 1, seed, false, null)!.problem.text).toBe(a.problem.text);
      }
    }
  });

  it('mulberry32 repeats for the same seed', () => {
    const a = mulberry32(5);
    const b = mulberry32(5);
    for (let i = 0; i < 10; i++) expect(a()).toBe(b());
  });
});

describe('sticky spots', () => {
  it('becomes sticky on the third miss in 14 days and clears after 3 right', () => {
    const m: StickyMap = {};
    const t = 1e12;
    expect(noteSticky(m, 'g3-x', 'L1', true, null, t)).toBe(false);
    expect(Object.keys(m)).toEqual([]);
    expect(noteSticky(m, 'g3-x', 'L1', false, sample(1), t)).toBe(false);
    expect(noteSticky(m, 'g3-x', 'L1', false, sample(2), t + DAY)).toBe(false);
    expect(noteSticky(m, 'g3-x', 'L1', false, sample(3), t + 2 * DAY)).toBe(true);
    const rec = m['g3-x|L1'];
    expect(isSticky(rec, t + 2 * DAY)).toBe(true);
    expect(stickyRows(m, t + 2 * DAY)).toEqual([{ skill: 'g3-x', kind: 'L1', misses: 3, cleared: false, samples: [sample(1), sample(2), sample(3)] }]);
    delete rec.unsent;
    noteSticky(m, 'g3-x', 'L1', true, null, t + 3 * DAY);
    noteSticky(m, 'g3-x', 'L1', true, null, t + 3 * DAY);
    expect(rec.unsent).toBeUndefined();
    noteSticky(m, 'g3-x', 'L1', true, null, t + 3 * DAY);
    expect(isSticky(rec, t + 3 * DAY)).toBe(false);
    expect(stickyRows(m, t + 3 * DAY)[0].cleared).toBe(true);
  });

  it('does not count misses older than 14 days, and prunes quiet spots', () => {
    const m: StickyMap = {};
    const t = 1e12;
    noteSticky(m, 'a-b', 'L0', false, null, t);
    noteSticky(m, 'a-b', 'L0', false, null, t + DAY);
    expect(noteSticky(m, 'a-b', 'L0', false, null, t + 20 * DAY)).toBe(false);
    prune(m, t + 40 * DAY);
    expect(m).toEqual({});
  });

  it('keeps only safe answer text', () => {
    expect(cleanGiven('Ava 12<b>')).toBe(' 12');
    expect(cleanGiven('3/4')).toBe('3/4');
    expect(cleanGiven('8', ['6', '7', '8'])).toBe('#2');
    expect(cleanGiven('nope', ['6'])).toBe('');
    expect(givenText('#2', ['6', '7', '8'])).toBe('8');
    expect(givenText('12', undefined)).toBe('12');
  });

  it('flags a kid who could use a hand', () => {
    expect(needsHand({ missRow: 3, startScore: null, hints: 0 }, 10)).toBe('misses');
    expect(needsHand({ missRow: 0, startScore: 60, hints: 0 }, 44)).toBe('drop');
    expect(needsHand({ missRow: 1, startScore: 60, hints: 3 }, 55)).toBe('hints');
    expect(needsHand({ missRow: 2, startScore: 60, hints: 2 }, 50)).toBeNull();
  });

  it('ranks spots by how many kids share them', () => {
    const r = rankSpots([
      { rider_id: 'a', skill: 's1', kind: 'L0' },
      { rider_id: 'b', skill: 's2', kind: 'L1' },
      { rider_id: 'c', skill: 's2', kind: 'L1' },
    ]);
    expect(r.map((g) => [g.skill, g.rows.length])).toEqual([['s2', 2], ['s1', 1]]);
  });
});
