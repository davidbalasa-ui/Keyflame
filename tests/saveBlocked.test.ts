import { afterEach, describe, expect, it, vi } from 'vitest';
import { createProfile, forgetDb, savesBlocked, writeSave, type SaveData } from '../src/save/store';

const dataOf = (): SaveData => ({ version: 1, activeId: null, writtenAt: 0, profiles: [createProfile('Quiet Spark')] }) as unknown as SaveData;
const storage = (full: boolean) => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    removeItem: (k: string) => void m.delete(k),
    setItem: (k: string, v: string) => {
      if (full) throw new Error('QuotaExceededError');
      m.set(k, v);
    },
  };
};

describe('a browser that cannot keep saves says so', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    forgetDb();
  });
  it('is not blocked when localStorage works', async () => {
    vi.stubGlobal('localStorage', storage(false));
    vi.stubGlobal('indexedDB', undefined);
    await writeSave(dataOf());
    expect(savesBlocked()).toBe(false);
  });
  it('is blocked when localStorage refuses and there is no database, and clears when it works again', async () => {
    vi.stubGlobal('localStorage', storage(true));
    vi.stubGlobal('indexedDB', undefined);
    await writeSave(dataOf());
    expect(savesBlocked()).toBe(true);
    vi.stubGlobal('localStorage', storage(false));
    await writeSave(dataOf());
    expect(savesBlocked()).toBe(false);
  });
});
