// App state and screen switching.

import { LS_KEY, MAX_PROFILES, loadedSaveStamp, saveStampOf, NAME_ADJECTIVES, NAME_NOUNS, createProfile, loadSave, onLateSave, writeSave, type InputMode, type Profile, type SaveData } from '../save/store';
import { readGuestVisit, writeGuestVisit } from '../save/guest';
import { setSoundEnabled, wireAudioUnlock } from './sound';
import { grantSupporter } from '../game/supporter';
import { countUsage } from './usage';

export type Screen = (root: HTMLElement) => (() => void) | void;

interface AppState {
  save: SaveData;
  root: HTMLElement;
  cleanup: (() => void) | null;
  sessionStart: number;
  breakShown: boolean;
  /** The guest rider: anyone who just opens the game and plays. Kept for this visit only. */
  guest: Profile | null;
}

let state: AppState;

/** Minutes of play before the game suggests a break. */
export const BREAK_AFTER_MIN = 20;

/**
 * The device's database answered only after the game had started without its save (Safari can
 * take that long). Its riders join this visit instead of being written over by it.
 */
function adoptLateSave(late: SaveData): void {
  if (!state || stale) return;
  const here = new Set(state.save.profiles.map((p) => p.id));
  const back = late.profiles.filter((p) => !here.has(p.id)).slice(0, MAX_PROFILES - state.save.profiles.length);
  if (!back.length) return;
  state.save.profiles.push(...back);
  // A guest still on a home screen has nothing to lose: open again as the rider who played last.
  const atRest = isGuest() && !!state.root.querySelector('.hub.home, .math-home, .spell-home');
  if (atRest && back.some((p) => p.id === late.activeId)) {
    state.save.activeId = late.activeId;
    void persistNow().then(() => location.reload());
  } else void persistNow();
}

export async function startApp(root: HTMLElement, first: Screen): Promise<void> {
  onLateSave(adoptLateSave);
  state = { save: await loadSave(), root, cleanup: null, sessionStart: Date.now(), breakShown: false, guest: null };
  const visit = readGuestVisit(tabStore(), deviceStore());
  // A guest who is already a saved rider here (kept in another tab) is not a guest again.
  const saved = !!visit?.guest && state.save.profiles.some((x) => x.id === visit.guest?.id);
  state.guest = saved ? null : (visit?.guest ?? null);
  guestAsked = visit?.asked ?? false;
  guestReturned = visit?.returned ?? false;
  // Straight into the game: the guest of this visit, else the rider who played last,
  // else a brand new guest. Nobody has to pick or type anything to start flying.
  if (visit?.active && state.guest) state.save.activeId = state.guest.id;
  else if (!state.save.profiles.some((x) => x.id === state.save.activeId)) playAsGuest();
  claimSupporterReturn();
  applySettings();
  wireAudioUnlock();
  watchHardwareKeyboard();
  go(first);
}

export function saveData(): SaveData {
  return state.save;
}

export function profile(): Profile {
  const p = isGuest() ? state.guest : state.save.profiles.find((x) => x.id === state.save.activeId);
  if (!p) throw new Error('No active profile');
  return p;
}

/** Every rider on the device, and this visit's guest. */
export function allRiders(): Profile[] {
  const list = [...state.save.profiles];
  if (state.guest && !list.includes(state.guest)) list.push(state.guest);
  return list;
}

export function hasProfile(): boolean {
  return isGuest() || state.save.profiles.some((x) => x.id === state.save.activeId);
}

/** This visit's guest, playing or not. */
export function guestRider(): Profile | null {
  return state.guest;
}

/** True while the guest is playing: progress lasts for this visit only. */
export function isGuest(): boolean {
  return !!state.guest && state.save.activeId === state.guest.id;
}

// Storage can be blocked (private modes): then the guest lasts until the page reloads.
const storeOf = (get: () => Storage): Storage | null => {
  try {
    return get();
  } catch {
    return null;
  }
};
const tabStore = (): Storage | null => storeOf(() => sessionStorage);
const deviceStore = (): Storage | null => storeOf(() => localStorage);
let guestAsked = false;
let guestReturned = false;
let goneGuestId: string | undefined;

function writeGuest(): void {
  writeGuestVisit(tabStore(), deviceStore(), state.guest, isGuest(), guestAsked, goneGuestId);
}

/** True when the guest has a dragon and nobody has answered Keep me in this visit. */
export const keepUnanswered = (): boolean => isGuest() && !guestAsked && profile().dragons.length > 0 && roomForRider();

/** Keep me was answered (kept, or Not now): it is not offered again in this visit. */
export function answerKeep(): void {
  guestAsked = true;
  writeGuest();
}

/** The guest came back from an earlier visit, so whoever holds the device may be someone new. */
export const guestCameBack = (): boolean => guestReturned && isGuest();

/**
 * "Not my dragon": the guest from an earlier visit stays on the device as a rider (their
 * dragons are never thrown away) and a brand new guest starts.
 */
export function startFreshGuest(): void {
  const old = state.guest;
  if (!old || !roomForRider()) return;
  state.save.profiles.push(old);
  goneGuestId = old.id;
  state.guest = createProfile(randomRiderName());
  state.save.activeId = state.guest.id;
  guestAsked = false;
  guestReturned = false;
  void persistNow();
  applySettings();
}

const anyOf = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
export const randomRiderName = (): string => `${anyOf(NAME_ADJECTIVES)} ${anyOf(NAME_NOUNS)}`;

/** Plays as this visit's guest (or as `next`, who becomes it), making one if there isn't one yet. */
export function playAsGuest(next?: Profile): Profile {
  if (next) {
    state.guest = next;
    guestAsked = false;
    guestReturned = false;
  } else if (!state.guest) state.guest = createProfile(randomRiderName());
  state.save.activeId = state.guest.id;
  writeGuest();
  applySettings();
  return state.guest;
}

/** Saves this visit's guest as a rider on the device. Null when the device is full. */
export function keepGuest(name?: string): Profile | null {
  const g = state.guest;
  if (!g || roomForRider() === false) return null;
  if (name) g.name = name;
  state.save.profiles.push(g);
  goneGuestId = g.id;
  state.guest = null;
  state.save.activeId = g.id;
  applyPendingSupporter();
  // Saved at once, not after the usual short wait: the guest copy is gone now, so a reload
  // right away must find the new rider.
  void persistNow();
  countUsage('kept', g);
  return g;
}

export const roomForRider = (): boolean => state.save.profiles.length < MAX_PROFILES;

/** Rides as one of the device's saved riders. */
export function switchRider(p: Profile): void {
  state.save.activeId = p.id;
  writeGuest();
  applyPendingSupporter();
  persist();
  applySettings();
}

let pending: number | undefined;
// Set once another tab saves: this tab's copy is old, so it stops saving (it would wipe out
// the other tab's progress) and reloads the save as soon as it's looked at again.
let stale = false;
/** Saves soon, batching bursts of changes into one write. */
export function persist(): void {
  writeGuest();
  clearTimeout(pending);
  if (stale) return;
  pending = window.setTimeout(() => {
    pending = undefined;
    void writeSave(state.save);
  }, 150);
}

export function persistNow(): Promise<void> {
  writeGuest();
  clearTimeout(pending);
  pending = undefined;
  return stale ? Promise.resolve() : writeSave(state.save);
}

const reloadIfStale = (): void => {
  if (stale && document.visibilityState === 'visible') location.reload();
};
window.addEventListener('storage', (e) => {
  if (e.key !== LS_KEY || e.newValue === null || !state) return;
  // Safari can deliver the last page's own save (written as it was left) to the page that
  // replaced it, after that page has already loaded it. Only a newer save means another tab.
  if (saveStampOf(e.newValue) <= loadedSaveStamp()) return;
  stale = true;
  clearTimeout(pending);
  reloadIfStale();
});
document.addEventListener('visibilitychange', reloadIfStale);
// Leaving or reloading the page: write any save still waiting for its short delay.
window.addEventListener('pagehide', () => {
  if (state) writeGuest();
  if (pending !== undefined && state && !stale) void persistNow();
});

export function applySettings(): void {
  const s = hasProfile() ? profile().settings : null;
  const body = document.body.classList;
  body.toggle('reduced-motion', !!s?.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches);
  body.toggle('dyslexia-font', !!s?.dyslexiaFont);
  body.toggle('large-text', !!s?.largeText);
  setSoundEnabled(s?.sound ?? true);
}

export function go(screen: Screen): void {
  state.cleanup?.();
  state.cleanup = null;
  state.root.replaceChildren();
  // A screen that forgot to clean up its typing panel must not leave the typing layout on.
  state.root.classList.remove('kb-typing');
  window.scrollTo(0, 0);
  state.cleanup = screen(state.root) ?? null;
  guardBack();
}

// The browser's back (Android's back gesture, an iPad swipe) steps back inside the game, the
// way the screen's own ← Back does, instead of leaving Keyflame. Home lets it leave.
let guarded = false;
let dropping = false;
function guardBack(): void {
  const home = !!state.root.querySelector('.hub.home');
  if (guarded && home) {
    // Back home by the game's own buttons: take the extra step off, so Back leaves from here.
    guarded = false;
    dropping = true;
    history.back();
  }
  if (guarded || home) return;
  history.pushState({ keyflame: true }, '');
  guarded = true;
}
window.addEventListener('popstate', () => {
  // A badge card scanned while the game is open changes the # part: that's a join, not a back.
  if (location.hash.includes('join=') || !state) return;
  if (dropping) {
    dropping = false;
    return;
  }
  guarded = false;
  const back = [...state.root.querySelectorAll<HTMLButtonElement>('.top-bar button')].find((b) => b.textContent?.startsWith('←'));
  if (back) back.click();
  else if (!state.root.querySelector('.hub.home')) void import('./screens/hub').then((m) => go(m.hub));
});

/** True once per session after enough play, so the hub can suggest a rest. */
export function breakDue(): boolean {
  if (state.breakShown) return false;
  if (Date.now() - state.sessionStart < BREAK_AFTER_MIN * 60000) return false;
  state.breakShown = true;
  return true;
}

window.addEventListener('pagehide', () => void persistNow());

/**
 * Picks how the player types: 'auto' means the tap keyboard on phones and tablets,
 * unless a real keyboard has been used (an iPad in a keyboard case, say).
 */
export function inputMode(): InputMode {
  const pick = hasProfile() ? profile().settings.input : 'auto';
  if (pick !== 'auto') return pick;
  if (hardwareKeys) return 'keyboard';
  return matchMedia('(pointer: coarse) and (hover: none)').matches ? 'touch' : 'keyboard';
}

const HARDWARE_KEY = 'keyflame-hardware-keyboard';
let hardwareKeys = false;
try {
  hardwareKeys = sessionStorage.getItem(HARDWARE_KEY) === '1';
} catch {
  // Private browsing can block storage; the next key press finds the keyboard again.
}

/** Remembers, for this visit, that a real keyboard is attached. */
export function noteHardwareKey(): void {
  if (hardwareKeys) return;
  hardwareKeys = true;
  try {
    sessionStorage.setItem(HARDWARE_KEY, '1');
  } catch {
    // Remembered in memory only.
  }
}

/**
 * A key press outside a text field can only come from a real keyboard: the on-screen
 * keyboard of a phone or tablet only opens inside one.
 */
export function isHardwareKey(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  if (t && (t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return false;
  return e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;
}

function watchHardwareKeyboard(): void {
  document.addEventListener('keydown', (e) => {
    if (isHardwareKey(e)) noteHardwareKey();
  }, true);
}

const PENDING_KEY = 'keyflame-supporter-pending';

/**
 * The checkout sends buyers back to ?supporter=thanks. This is an honor system:
 * there are no accounts to check a receipt against yet.
 */
function claimSupporterReturn(): void {
  const url = new URL(location.href);
  if (url.searchParams.get('supporter') === 'thanks') {
    url.searchParams.delete('supporter');
    history.replaceState(null, '', url.toString());
    try {
      localStorage.setItem(PENDING_KEY, '1');
    } catch {
      // ignore
    }
  }
  applyPendingSupporter();
}

/** Gives the supporter pack to the rider who is playing, once one is chosen. */
export function applyPendingSupporter(): void {
  let pending = false;
  try {
    pending = localStorage.getItem(PENDING_KEY) === '1';
  } catch {
    return;
  }
  // A guest's pack would vanish with the visit, so it waits for a saved rider.
  if (!pending || !hasProfile() || isGuest()) return;
  grantSupporter(profile());
  try {
    localStorage.removeItem(PENDING_KEY);
  } catch {
    // ignore
  }
  persist();
}
