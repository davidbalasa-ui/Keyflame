import { describe, expect, it } from 'vitest';
import { GUEST_KEY, guestKeptOnDevice, readGuestVisit, writeGuestVisit } from '../src/save/guest';
import { createProfile, type OwnedDragon, type Profile } from '../src/save/store';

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
const guest = (name: string, hatched: boolean): Profile => {
  const p = createProfile(name);
  if (hatched) p.dragons.push({ id: 'd1', name: 'Cinder', tribe: 'emberback', palette: 0, xp: 0, hatchedAt: 1 } as unknown as OwnedDragon);
  return p;
};

describe('a guest who has hatched a dragon', () => {
  it('is kept on the device, so closing the tab does not lose the dragon', () => {
    const device = fakeStorage();
    const g = guest('Swift Ember', true);
    writeGuestVisit(fakeStorage(), device, g, true, false);
    // A new tab: its sessionStorage is empty.
    const back = readGuestVisit(fakeStorage(), device)!;
    expect(back.guest?.id).toBe(g.id);
    expect(back.guest?.dragons).toHaveLength(1);
    expect(back).toMatchObject({ active: true, asked: false, returned: true });
  });

  it('keeps the tab copy first: a reload is the same visit and remembers Not now', () => {
    const tab = fakeStorage();
    const device = fakeStorage();
    writeGuestVisit(tab, device, guest('Swift Ember', true), true, true);
    expect(readGuestVisit(tab, device)).toMatchObject({ asked: true, returned: false });
  });

  it('survives a tab whose own storage is blocked or full', () => {
    const device = fakeStorage();
    const g = guest('Swift Ember', true);
    writeGuestVisit(fakeStorage(true), device, g, true, false);
    expect(readGuestVisit(null, device)?.guest?.id).toBe(g.id);
    expect(() => writeGuestVisit(fakeStorage(true), fakeStorage(true), g, true, false)).not.toThrow();
  });

  it('reads a damaged device copy as no guest', () => {
    const device = fakeStorage();
    device.setItem(GUEST_KEY, '{oops');
    expect(readGuestVisit(fakeStorage(), device)).toBeNull();
  });
});

describe('what the device does not keep', () => {
  it('a guest with no dragon lasts for the tab only', () => {
    const tab = fakeStorage();
    const device = fakeStorage();
    writeGuestVisit(tab, device, guest('Bold Comet', false), true, false);
    expect(device.data.has(GUEST_KEY)).toBe(false);
    expect(readGuestVisit(tab, device)?.returned).toBe(false);
  });

  it('a guest seated in a class: the next kid on a shared iPad must not open as them', () => {
    const g = guest('Brave Rider', true);
    g.classCode = 'BCDFGH';
    expect(guestKeptOnDevice(g)).toBe(false);
    const device = fakeStorage();
    writeGuestVisit(fakeStorage(), device, g, true, false);
    expect(device.data.has(GUEST_KEY)).toBe(false);
  });

  it('a guest kept as a rider: the device copy goes, so they are not there twice', () => {
    const tab = fakeStorage();
    const device = fakeStorage();
    const g = guest('Swift Ember', true);
    writeGuestVisit(tab, device, g, true, false);
    writeGuestVisit(tab, device, null, false, true, g.id);
    expect(device.data.has(GUEST_KEY)).toBe(false);
    expect(readGuestVisit(tab, device)).toBeNull();
    // "Not my dragon": the old guest became a rider and a new guest with no dragon plays.
    writeGuestVisit(tab, device, g, true, false);
    writeGuestVisit(tab, device, guest('Bold Comet', false), true, false, g.id);
    expect(device.data.has(GUEST_KEY)).toBe(false);
  });

  it('another tab’s guest with a dragon is not cleared by this tab’s new guest', () => {
    const device = fakeStorage();
    const theirs = guest('Swift Ember', true);
    writeGuestVisit(fakeStorage(), device, theirs, true, false);
    writeGuestVisit(fakeStorage(), device, guest('Bold Comet', false), true, false);
    writeGuestVisit(fakeStorage(), device, null, false, false, 'someone-else');
    expect(readGuestVisit(fakeStorage(), device)?.guest?.id).toBe(theirs.id);
  });
});
