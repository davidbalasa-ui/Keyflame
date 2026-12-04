import { describe, expect, it } from 'vitest';
import { newTally, praiseLine, tallyAnswer } from '../src/game/praise';

const play = (answers: Array<boolean | 'steps'>) => {
  const t = newTally();
  const run = { now: 0, lastMiss: false };
  let after = false;
  for (const a of answers) {
    if (a === 'steps') {
      after = true;
      continue;
    }
    tallyAnswer(t, a, after, run);
    after = false;
  }
  return t;
};

describe('praise names what the kid did', () => {
  it('counts runs, comebacks and right answers after the steps', () => {
    const t = play([true, true, false, 'steps', true, true, false, true]);
    expect(t).toEqual({ answered: 7, right: 5, bestRun: 2, comebacks: 2, usedSteps: 1 });
  });
  it('picks the steps line first, then comebacks, then the climb, then a run', () => {
    expect(praiseLine(play([false, 'steps', true]))).toMatch(/After the steps/);
    expect(praiseLine(play([false, true, false, true]))).toMatch(/bounced back after a miss 2 times/);
    expect(praiseLine(play([true, true]), { from: 20, to: 40 })).toMatch(/climbed 20 points/);
    expect(praiseLine(play([true, true, true, true, true]))).toMatch(/^5 right in a row/);
  });
  it('never praises the person, and says nothing for an empty round', () => {
    expect(praiseLine(newTally())).toBeNull();
    const lines = [
      praiseLine(play([false, false, false, false, false])),
      praiseLine(play([true])),
      praiseLine(play([false, true])),
    ];
    for (const l of lines) {
      expect(l).toBeTruthy();
      expect(l).not.toMatch(/smart|genius|natural|talent|best/i);
    }
  });
});

import { createProfile } from '../src/save/store';
import { thenAndNow } from '../src/game/riderStats';

describe('then vs now on the Progress page', () => {
  const race = (at: number, wpm: number, input: 'keyboard' | 'touch' = 'keyboard') => ({ at, wpm, accuracy: 0.95, place: 2, input, course: 'x' });
  it('shows start speed against the last three races once they are faster', () => {
    const p = createProfile('Test');
    p.startSpeed = { keyboard: { wpm: 8, at: 100 } };
    p.races = [race(400, 15), race(300, 14), race(200, 13), race(90, 7)] as typeof p.races;
    expect(thenAndNow(p)).toEqual({ kind: 'keyboard', then: 8, now: 14 });
  });
  it('stays hidden with too few races or no gain', () => {
    const p = createProfile('Test');
    p.startSpeed = { keyboard: { wpm: 12, at: 100 } };
    p.races = [race(300, 14), race(200, 13)] as typeof p.races;
    expect(thenAndNow(p)).toBeNull();
    p.races = [race(400, 10), race(300, 11), race(200, 12)] as typeof p.races;
    expect(thenAndNow(p)).toBeNull();
  });
});
