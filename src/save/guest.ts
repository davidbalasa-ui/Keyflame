// The guest: whoever is playing without a saved rider. A guest's play lives in the tab
// (sessionStorage). From the first hatch it is also kept on the device (localStorage), so a
// closed tab never loses a dragon. Nothing here leaves the device, and no name is asked for.

import { normalizeProfile, type Profile } from './store';

export const GUEST_KEY = 'keyflame-guest';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface GuestVisit {
  guest: Profile | null;
  /** The guest was the one playing. */
  active: boolean;
  /** Keep me was answered in this tab. */
  asked: boolean;
  /** Brought back from the device copy: a new visit, maybe by another kid. */
  returned: boolean;
}

/**
 * A guest the device keeps: one with a dragon. A guest seated in a class is left out: that
 * only happens on a full shared iPad, where the next kid must not open as this one, and the
 * wing's history already holds their progress.
 */
export const guestKeptOnDevice = (g: Profile): boolean => g.dragons.length > 0 && !g.classCode;

function parse(store: Store | null): { guest: Profile | null; active: boolean; asked: boolean } | null {
  try {
    const raw = JSON.parse(store?.getItem(GUEST_KEY) ?? 'null') as { guest?: unknown; active?: boolean; asked?: boolean } | null;
    return raw ? { guest: normalizeProfile(raw.guest), active: raw.active === true, asked: raw.asked === true } : null;
  } catch {
    return null;
  }
}

/** This tab's guest, else the guest the device kept from an earlier visit. */
export function readGuestVisit(tab: Store | null, device: Store | null): GuestVisit | null {
  const here = parse(tab);
  if (here?.guest) return { ...here, returned: false };
  const kept = parse(device);
  if (kept?.guest) return { guest: kept.guest, active: kept.active, asked: false, returned: true };
  return here ? { ...here, returned: false } : null;
}

const attempt = (fn: () => void): void => {
  try {
    fn();
  } catch {
    // Blocked or full storage: the other copy, or the open page, still holds the guest.
  }
};

/** `goneId`: the guest this tab had until it became a saved rider (its device copy goes too). */
export function writeGuestVisit(tab: Store | null, device: Store | null, guest: Profile | null, active: boolean, asked: boolean, goneId?: string): void {
  attempt(() => {
    if (guest) tab?.setItem(GUEST_KEY, JSON.stringify({ guest, active, asked }));
    else tab?.removeItem(GUEST_KEY);
  });
  attempt(() => {
    if (guest && guestKeptOnDevice(guest)) device?.setItem(GUEST_KEY, JSON.stringify({ guest, active }));
    else {
      // Only this tab's own guest is cleared: another tab's guest with a dragon stays.
      const kept = parse(device)?.guest;
      if (!kept || kept.id === guest?.id || kept.id === goneId) device?.removeItem(GUEST_KEY);
    }
  });
}
