// When to offer to keep a device's dragons safe on iPad and iPhone (see src/ui/keepSafe.ts).

import type { SaveData } from '../save/store';

/** Under Safari's 7 days, so a kid who taps Later still hears again before a wipe. */
export const LATER_DAYS = 3;
/** About two lessons of typing: enough that losing it would sting. */
export const WORTH_KEEPING_KEYS = 150;

/** A saved rider here has played enough that a Safari wipe would hurt. */
export function worthKeeping(save: SaveData): boolean {
  return save.profiles.some((p) => p.totals.correctKeys >= WORTH_KEEPING_KEYS || p.dragons.length > 0);
}

/** Which keep-safe sheet Home should open on this visit, if any. */
export function keepSafeDue(save: SaveData, o: { apple: boolean; installed: boolean; guest: boolean; later: number; skipped: boolean; now: number }): 'homescreen' | 'paste' | null {
  if (!o.apple) return null;
  if (o.installed) return save.profiles.length === 0 && !o.skipped ? 'paste' : null;
  if (o.guest || !worthKeeping(save)) return null;
  return o.now >= o.later ? 'homescreen' : null;
}
