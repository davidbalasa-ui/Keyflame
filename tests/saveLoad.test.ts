import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LS_KEY, RESCUE_KEY, createProfile, forgetDb, loadSave, migrate, normalizeProfile, onLateSave, pickSave, rescuedSaves, writeSave, type SaveData } from '../src/save/store';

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
  it('keeps the older copy when the newer one would lose a dragon in the reading', () => {
    const older = rider('a', 'Flyer');
    older.dragons = [{ id: 'd1', tribe: 'emberwing', palette: 0, name: 'Kept', xp: 5, hatchedAt: 1 }];
    const newer = rider('a', 'Flyer', 40);
    newer.dragons = [{ tribe: 'emberwing', palette: 0, name: 'No id', xp: 9, hatchedAt: 2 }];
    const got = pickSave([saveOf(10, newer), saveOf(5, older)]);
    expect(got.save.profiles[0].dragons.map((d) => d.id)).toEqual(['d1']);
    expect(got.stamp).toBe(5);
    expect(got.damaged).toEqual(saveOf(10, newer));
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
    forgetDb();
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
    expect(JSON.parse(ls.data.get(RESCUE_KEY)!)[0].save).toBe(cut);
    // Playing on writes a new save; the set-aside copy stays, also after another bad load.
    data.profiles.push(createProfile('New Kid'));
    await writeSave(data);
    ls.data.set(LS_KEY, '{oops');
    await loadSave();
    ls.data.set(LS_KEY, '{oops again');
    await loadSave();
    // The first copy set aside is never pushed out; the second place holds the latest.
    const kept = JSON.parse(ls.data.get(RESCUE_KEY)!) as { save: string }[];
    expect(kept.map((r) => r.save)).toEqual([cut, '{oops again']);
  });
  it('a full localStorage does not stop loading or saving', async () => {
    vi.stubGlobal('localStorage', fakeStorage(true));
    vi.stubGlobal('indexedDB', undefined);
    const data = await loadSave();
    data.profiles.push(createProfile('Kid'));
    await expect(writeSave(data)).resolves.toBeUndefined();
  });
});

/**
 * A stand-in IndexedDB holding one value. `openAfter` delays the first open (a slow or stuck
 * Safari database); every answer comes on a later tick, as in a browser.
 */
function fakeDb(start: unknown = undefined, openAfter = 0) {
  const box = { value: start, puts: 0 };
  let opens = 0;
  const later = (fn: () => void, ms = 0) => setTimeout(fn, ms);
  const db = {
    onversionchange: null,
    onclose: null,
    close: () => undefined,
    transaction: () => {
      const tx: { oncomplete?: () => void; onerror?: () => void; onabort?: () => void; error: null; objectStore: () => unknown } = {
        error: null,
        objectStore: () => ({
          get: () => {
            const req: { result?: unknown; onsuccess?: () => void } = {};
            later(() => {
              req.result = box.value === undefined ? undefined : JSON.parse(JSON.stringify(box.value));
              req.onsuccess?.();
            });
            return req;
          },
          put: (v: unknown) => {
            later(() => {
              box.value = JSON.parse(JSON.stringify(v));
              box.puts++;
            }, 1);
            later(() => tx.oncomplete?.(), 2);
          },
        }),
      };
      return tx;
    },
  };
  const indexedDB = {
    open: () => {
      const req: { result?: unknown; onsuccess?: () => void } = {};
      later(() => {
        req.result = db;
        req.onsuccess?.();
      }, opens++ ? 0 : openAfter);
      return req;
    },
  };
  return { box, indexedDB };
}

describe('saves the page has not seen are never written over unseen', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    onLateSave(null);
    forgetDb();
  });
  const names = () => rescuedSaves().flatMap((r) => r.riders.map((p) => p.name));

  it('ordinary play sets nothing aside', async () => {
    const ls = fakeStorage();
    const { box, indexedDB } = fakeDb(saveOf(5, rider('a', 'Brave Flyer', 3)));
    ls.data.set(LS_KEY, JSON.stringify(saveOf(5, rider('a', 'Brave Flyer', 3))));
    vi.stubGlobal('localStorage', ls);
    vi.stubGlobal('indexedDB', indexedDB);
    const loading = loadSave();
    await vi.advanceTimersByTimeAsync(50);
    const data = await loading;
    for (let i = 0; i < 3; i++) {
      data.profiles[0].embers += 1;
      const w = writeSave(data);
      await vi.advanceTimersByTimeAsync(50);
      await w;
    }
    expect(box.puts).toBe(3);
    expect((box.value as SaveData).profiles[0].embers).toBe(6);
    expect(ls.data.has(RESCUE_KEY)).toBe(false);
  });

  it('a database that answers after the wait: the guest save does not erase the real riders', async () => {
    for (const stamp of [7, undefined]) {
      const ls = fakeStorage();
      // Safari cleared localStorage or it never held the save; the database is very slow to open.
      const real = { version: 1, activeId: 'a', writtenAt: stamp, profiles: [rider('a', 'Brave Flyer', 40)] };
      const { box, indexedDB } = fakeDb(real, 20000);
      vi.stubGlobal('localStorage', ls);
      vi.stubGlobal('indexedDB', indexedDB);
      const late: SaveData[] = [];
      onLateSave((s) => late.push(s));
      const loading = loadSave();
      await vi.advanceTimersByTimeAsync(15001);
      const data = await loading;
      expect(data.profiles).toEqual([]);
      // The kid plays as a guest: the game saves its rider-less save.
      const w = writeSave(data);
      await vi.advanceTimersByTimeAsync(6000);
      await w;
      expect(late.map((s) => s.profiles[0].name)).toEqual(['Brave Flyer']);
      expect(names()).toContain('Brave Flyer');
      expect(rescuedSaves()[0].riders[0].embers).toBe(40);
      // The game takes the riders in and saves again: the database holds them once more.
      data.profiles.push(...late[0].profiles);
      const w2 = writeSave(data);
      await vi.advanceTimersByTimeAsync(50);
      await w2;
      expect((box.value as SaveData).profiles[0].name).toBe('Brave Flyer');
      vi.unstubAllGlobals();
      forgetDb();
    }
  });

  it('a save another tab wrote is set aside before this page writes over it', async () => {
    const ls = fakeStorage();
    const { box, indexedDB } = fakeDb(saveOf(5, rider('a', 'Brave Flyer', 3)));
    vi.stubGlobal('localStorage', ls);
    vi.stubGlobal('indexedDB', indexedDB);
    const loading = loadSave();
    await vi.advanceTimersByTimeAsync(50);
    const data = await loading;
    box.value = saveOf(Date.now() + 1000, rider('a', 'Brave Flyer', 99));
    const w = writeSave(data);
    await vi.advanceTimersByTimeAsync(50);
    await w;
    expect(rescuedSaves()[0].riders[0].embers).toBe(99);
  });

  it('a full localStorage does not leave an old copy to be loaded over newer progress', async () => {
    const ls = fakeStorage();
    const { indexedDB } = fakeDb(saveOf(5, rider('a', 'Brave Flyer', 3)));
    ls.data.set(LS_KEY, JSON.stringify(saveOf(5, rider('a', 'Brave Flyer', 3))));
    const full = { ...ls, setItem: () => { throw new Error('QuotaExceededError'); } };
    vi.stubGlobal('localStorage', full);
    vi.stubGlobal('indexedDB', indexedDB);
    const loading = loadSave();
    await vi.advanceTimersByTimeAsync(50);
    const data = await loading;
    data.profiles[0].embers = 50;
    const w = writeSave(data);
    await vi.advanceTimersByTimeAsync(50);
    await w;
    expect(ls.data.has(LS_KEY)).toBe(false);
    // Next visit: with no old copy to hurry it, the load waits for the database.
    const again = loadSave();
    await vi.advanceTimersByTimeAsync(50);
    expect((await again).profiles[0].embers).toBe(50);
  });

  it('keeps the old localStorage copy when the database could not take the save either', async () => {
    const ls = fakeStorage();
    ls.data.set(LS_KEY, JSON.stringify(saveOf(5, rider('a', 'Brave Flyer', 3))));
    vi.stubGlobal('localStorage', { ...ls, setItem: () => { throw new Error('QuotaExceededError'); } });
    vi.stubGlobal('indexedDB', undefined);
    const data = await loadSave();
    data.profiles[0].embers = 50;
    await writeSave(data);
    expect(ls.data.has(LS_KEY)).toBe(true);
  });

  it('a dragon lost in the reading is set aside with its save, and the rider still opens', async () => {
    const ls = fakeStorage();
    const hurt = rider('a', 'Brave Flyer');
    hurt.dragons = [{ id: 'd1', tribe: 'emberback', palette: 0, name: 'Cinder', xp: 5, hatchedAt: 1 }, { tribe: 'tidefin', palette: 1, name: 'No Id', xp: 900, hatchedAt: 2 }];
    ls.data.set(LS_KEY, JSON.stringify(saveOf(5, hurt)));
    vi.stubGlobal('localStorage', ls);
    vi.stubGlobal('indexedDB', undefined);
    const data = await loadSave();
    expect(data.profiles[0].dragons.map((d) => d.name)).toEqual(['Cinder']);
    expect(ls.data.get(RESCUE_KEY)).toContain('No Id');
  });
});
