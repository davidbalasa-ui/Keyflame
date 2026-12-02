import { describe, expect, it } from 'vitest';
import { carryIn, createProfile, emptySave, exportCarryCode, importCarryCode } from '../src/save/store';
import { keepSafeDue, WORTH_KEEPING_KEYS } from '../src/game/keepSafe';

const rider = (name: string, keys = 0, embers = 0) => {
  const p = createProfile(name);
  p.totals.correctKeys = keys;
  p.totals.embersEarned = embers;
  return p;
};

describe('carrying dragons into the Home Screen app', () => {
  it('copies every rider, the playing one first, and pastes them all back', () => {
    const a = rider('Brave Rider', 500, 40);
    const b = rider('Lucky Ember', 900, 80);
    b.classCode = 'ABCDEF';
    b.classBadge = 3;
    const code = exportCarryCode([a, b], b.id);
    const back = importCarryCode(code);
    expect(back.map((p) => p.id)).toEqual([b.id, a.id]);
    expect(back[0].classBadge).toBe(3);
    expect(back[0].totals.correctKeys).toBe(900);
  });

  it('reads a single code even when a notes app breaks it over lines', () => {
    const a = rider('Swift Scout', 300);
    const code = exportCarryCode([a], a.id);
    const broken = code.slice(0, 20) + '\n' + code.slice(20, 50) + '\n' + code.slice(50);
    expect(importCarryCode(broken).map((p) => p.id)).toEqual([a.id]);
  });

  it('finds nothing in junk', () => {
    expect(importCarryCode('hello there')).toEqual([]);
    expect(importCarryCode('')).toEqual([]);
  });

  it('never lets an older copy replace newer play, and keeps the 4 rider limit', () => {
    const save = emptySave();
    const newer = rider('Bright Spark', 900, 90);
    save.profiles.push(newer);
    const older = { ...newer, totals: { ...newer.totals, embersEarned: 10 } };
    const others = [1, 2, 3, 4].map((i) => rider(`Rider ${i}`));
    const landed = carryIn(save, [older, ...others]);
    expect(save.profiles[0].totals.embersEarned).toBe(90);
    expect(save.profiles.length).toBe(4);
    expect(landed.length).toBe(4);
  });
});

describe('when Home offers to keep dragons safe', () => {
  const base = { apple: true, installed: false, guest: false, later: 0, skipped: false, now: 1_000_000 };
  const played = () => {
    const s = emptySave();
    s.profiles.push(rider('Brave Rider', WORTH_KEEPING_KEYS));
    return s;
  };

  it('asks in Safari on iPad once a rider has something to lose', () => {
    expect(keepSafeDue(played(), base)).toBe('homescreen');
    expect(keepSafeDue(emptySave(), base)).toBeNull();
  });
  it('waits after Later, and leaves guests and other devices alone', () => {
    expect(keepSafeDue(played(), { ...base, later: base.now + 1 })).toBeNull();
    expect(keepSafeDue(played(), { ...base, guest: true })).toBeNull();
    expect(keepSafeDue(played(), { ...base, apple: false })).toBeNull();
  });
  it('offers Paste on the Home Screen app’s first visit only', () => {
    expect(keepSafeDue(emptySave(), { ...base, installed: true })).toBe('paste');
    expect(keepSafeDue(emptySave(), { ...base, installed: true, skipped: true })).toBeNull();
    expect(keepSafeDue(played(), { ...base, installed: true })).toBeNull();
  });
});
