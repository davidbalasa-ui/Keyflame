import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LS_KEY, RESCUE_KEY, createProfile, loadSave, migrate, normalizeProfile, pickSave, writeSave } from '../src/save/store';

const rider = (id: string, name: string, embers = 0) => ({ ...JSON.parse(JSON.stringify(createProfile(name))), id, embers });
const saveOf = (writtenAt: number, ...profiles: unknown[]) => ({ version: 1, activeId: null, writtenAt, profiles });

/** A stand-in localStorage; `full` makes every write fail like a full or private one. */
function fakeStorage(full = false) {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (full) throw new Error('QuotaExceededError');
      data.set(k, v);
    },
    removeItem: (k: string) => void data.delete(k),
  };
}

describe('reading a damaged save', () => {
  it('opens a rider whose fields are the wrong kind, keeping what is still good', () => {
    const p = normalizeProfile({ id: 'a', name: 'Kid', embers: 12, lessons: 7, dragons: 'no', nest: 3, basket: {}, settings: 'x', totals: null, races: {}, daily: 5, math: 7, spelling: [], keyStats: [], milestones: 'x' })!;
    expect(p.name).toBe('Kid');
    expect(p.embers).toBe(12);
    expect(p.lessons).toEqual({});
    expect(p.races).toEqual([]);
    expect(p.basket).toEqual([]);
    expect(p.nest).toBeTruthy();
    expect(p.settings.sound).toBe(true);
    expect(p.math).toBeUndefined();
    expect(p.spelling).toBeUndefined();
  });
  it('drops null entries inside lists instead of crashing on them', () => {
    const p = normalizeProfile({ id: 'a', name: 'Kid', races: [null, { place: 1, accuracy: 1 }], dragons: [null, 5], basket: [null] })!;
    expect(p.races).toHaveLength(1);
    expect(p.totals.wins).toBe(1);
    expect(p.basket).toEqual([]);
  });
  it('keeps an empty nest empty', () => {
    expect(normalizeProfile({ id: 'a', name: 'Kid', nest: null })!.nest).toBeNull();
  });
  it('never throws, whatever the stored value is', () => {
    for (const junk of [null, 5, 'x', [], {}, { profiles: 'x' }, { profiles: [null, 5, 'x', { id: 1 }, { id: 'a', name: 'Ok', dragons: [{ id: 'd', tribe: 5 }], lessonLog: [null], classOutbox: [null], streak: 5, challenges: [1], startSpeed: { keyboard: null } }] }]) {
      expect(() => migrate(junk)).not.toThrow();
    }
    expect(migrate({ profiles: [null, { id: 'a', name: 'Ok' }] }).profiles).toHaveLength(1);
  });
});

describe('choosing between the two stored copies', () => {
  it('takes the newer copy, and localStorage on a tie', () => {
    expect(pickSave([saveOf(5, rider('a', 'Ls')), saveOf(9, rider('a', 'Db'))]).save.profiles[0].name).toBe('Db');
    expect(pickSave([saveOf(9, rider('a', 'Ls')), saveOf(9, rider('a', 'Db'))]).save.profiles[0].name).toBe('Ls');
    expect(pickSave([saveOf(9, rider('a', 'Ls')), null]).stamp).toBe(9);
  });
  it('falls back to the older copy when the newer one lost its riders', () => {
    const older = saveOf(5, rider('a', 'Brave Flyer', 77));
    for (const broken of [{ writtenAt: 9 }, { writtenAt: 9, profiles: 'gone' }, saveOf(9, { broken: true }), 'text']) {
      const got = pickSave([broken, older]);
      expect(got.save.profiles[0].embers).toBe(77);
      expect(got.stamp).toBe(5);
    }
    expect(pickSave([saveOf(9, { broken: true }), older]).damaged).toEqual(saveOf(9, { broken: true }));
  });
  it('respects a newer save that really has no riders', () => {
    const got = pickSave([saveOf(9), saveOf(5, rider('a', 'Old'))]);
    expect(got.save.profiles).toEqual([]);
    expect(got.damaged).toBeNull();
  });
  it('with no clean copy, keeps the most riders it can and reports the damage', () => {
    const got = pickSave([saveOf(9, { broken: true }, rider('a', 'Kept')), null]);
    expect(got.save.profiles.map((p) => p.name)).toEqual(['Kept']);
    expect(got.damaged).toBeTruthy();
  });
  it('starts fresh when nothing is stored', () => {
    expect(pickSave([null, undefined])).toEqual({ save: migrate(null), stamp: 0, damaged: null });
  });
});

describe('loading on a device', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('opens from localStorage when IndexedDB never answers', async () => {
    const ls = fakeStorage();
    ls.data.set(LS_KEY, JSON.stringify(saveOf(5, rider('a', 'Brave Flyer'))));
    vi.stubGlobal('localStorage', ls);
    // Safari can leave an open hanging for ever: no success, no error.
    vi.stubGlobal('indexedDB', { open: () => ({}) });
    const loading = loadSave();
    await vi.advanceTimersByTimeAsync(3000);
    expect((await loading).profiles[0].name).toBe('Brave Flyer');
  });
  it('still starts when both stores are blocked', async () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('SecurityError'); } });
    vi.stubGlobal('indexedDB', undefined);
    const data = await loadSave();
    expect(data.profiles).toEqual([]);
    data.profiles.push(createProfile('Kid'));
    await expect(writeSave(data)).resolves.toBeUndefined();
  });
  it('sets a save it cannot read aside instead of letting the next save erase it', async () => {
    const ls = fakeStorage();
    const cut = '{"version":1,"profiles":[{"id":"r1","name":"Brave Fl';
    ls.data.set(LS_KEY, cut);
    vi.stubGlobal('localStorage', ls);
    vi.stubGlobal('indexedDB', undefined);
    const data = await loadSave();
    expect(data.profiles).toEqual([]);
    expect(JSON.parse(ls.data.get(RESCUE_KEY)!).save).toBe(cut);
    // Playing on writes a new save; the set-aside copy stays, also after another bad load.
    data.profiles.push(createProfile('New Kid'));
    await writeSave(data);
    ls.data.set(LS_KEY, '{oops');
    await loadSave();
    expect(JSON.parse(ls.data.get(RESCUE_KEY)!).save).toBe(cut);
  });
  it('a full localStorage does not stop loading or saving', async () => {
    vi.stubGlobal('localStorage', fakeStorage(true));
    vi.stubGlobal('indexedDB', undefined);
    const data = await loadSave();
    data.profiles.push(createProfile('Kid'));
    await expect(writeSave(data)).resolves.toBeUndefined();
  });
});
