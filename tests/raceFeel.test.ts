import { describe, expect, it } from 'vitest';
import { LAST_STRETCH, PASS_MARGIN, newPlaceTracker, ordinal, stepPlaces } from '../src/game/raceRules';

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
