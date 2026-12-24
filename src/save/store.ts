// Device saves. Everything stays in this browser: no accounts, no personal data.
// IndexedDB is the main store; localStorage is a fallback for browsers that block it.

import type { DayEntry } from '../game/dayLog';
import type { HandWhy, StickyMap } from '../game/stickySpots';
import type { AreaId, CheckIn } from '../game/checkIn';
import type { KeyStats } from '../engine/typing';
import type { ActivityPost } from '../net/classApi';
import type { TribeId } from '../game/dragons';
import type { UnitId } from '../content/lessons';
import type { ReadingLevel } from '../content/facts';

export const SAVE_VERSION = 1;
export const MAX_PROFILES = 4;
export const LESSON_LOG_MAX = 50;

export interface OwnedDragon {
  id: string;
  tribe: TribeId;
  palette: number;
  name: string;
  /** Correct keystrokes typed while this dragon was active. */
  xp: number;
  hatchedAt: number;
  /** Set only on the supporter's own Starglint dragon (id STARGLINT_ID). */
  skin?: 'starglint';
  /** Index into MARKINGS; older dragons have none and are plain. */
  marking?: number;
  /** Evolution stars, one per extra copy of this look hatched (0 to 4). */
  stars?: number;
  /** Starglint only: race without key hints, the rider's choice. */
  noHints?: boolean;
  /** Strength from Math: makes the dragon bigger and stronger (game/dragonGrowth.ts). */
  might?: number;
  /** Power from Spelling: unlocks breath, bolt, trail and aura effects (game/dragonGrowth.ts). */
  spark?: number;
  /** Runes carved in the Rune Tower while this dragon flew: glowing markings (unit ids). */
  runes?: string[];
  /** Quest map crests (path ids): a small glowing gem on the back for each chapter lit while this dragon flew. */
  crests?: string[];
}

/** The supporter pack's own dragon. It sits outside every tribe, set and perk. */
export const STARGLINT_ID = 'starglint';
export const isStarglint = (d: { id: string }): boolean => d.id === STARGLINT_ID;

/** Gives a supporter their Starglint dragon once. Returns it, or null when not a supporter. */
export function ensureStarglint(p: Profile): OwnedDragon | null {
  if (!p.supporter) return null;
  let d = p.dragons.find(isStarglint);
  if (!d) {
    // Stormcrest only fills the required field; the art, name and perk all come from Starglint.
    d = { id: STARGLINT_ID, tribe: 'stormcrest', palette: 0, name: 'Starglint', xp: 0, hatchedAt: Date.now(), skin: 'starglint' };
    p.dragons.push(d);
  }
  d.skin = 'starglint';
  d.stars = 0;
  return d;
}

export interface NestEgg {
  tribe: TribeId;
  /** Correct keystrokes of warmth so far. */
  warmth: number;
  seed: number;
}

export interface LessonResult {
  stars: number;
  bestWpm: number;
  bestAccuracy: number;
}

export interface RaceRecord {
  at: number;
  wpm: number;
  accuracy: number;
  place: number;
  input?: InputMode;
  course?: string;
}

/** keyboard = physical keys; touch = the game's tap keyboard; device = the phone's own keyboard. */
export type InputMode = 'keyboard' | 'touch' | 'device';

export interface Settings {
  sound: boolean;
  reducedMotion: boolean;
  dyslexiaFont: boolean;
  largeText: boolean;
  showKeyboard: boolean;
  /** 'auto' picks touch on phones and tablets, keyboard elsewhere. */
  input: InputMode | 'auto';
  /** Lessons let mistakes through and hide the clock. */
  relaxed: boolean;
  /** Which facts races use once every letter is learned; null until the player picks. */
  readingLevel: ReadingLevel | null;
}

export interface Profile {
  id: string;
  name: string;
  createdAt: number;
  embers: number;
  lessons: Record<string, LessonResult>;
  keyStats: KeyStats;
  /** bestWpm is for physical keyboards; touch typing keeps its own record. */
  totals: {
    correctKeys: number; races: number; lessons: number; bestWpm: number; bestTouchWpm: number; minutes: number;
    wins: number;
    /** Races at 98% accuracy or better, and races with no mistakes. */
    cleanRaces: number;
    perfectRaces: number;
    /** Every ember ever earned, even ones spent since. */
    embersEarned: number;
    /** Different days with a race or lesson. */
    playDays: number;
  };
  nest: NestEgg | null;
  basket: TribeId[];
  dragons: OwnedDragon[];
  activeDragonId: string | null;
  unitsRewarded: UnitId[];
  races: RaceRecord[];
  daily: { date: string; races: number; lessons: number };
  lastBackupAt: number;
  settings: Settings;
  /** Milestone eggs already awarded. */
  milestones: string[];
  /** Courses whose story rival has been beaten. */
  rivalsBeaten: string[];
  /** Aerie decorations owned. */
  decor: string[];
  supporter: boolean;
  /** The code that unlocks the supporter pack on another device, if this rider has it. */
  supporterCode?: string;
  /** Facts typed in races, oldest first. This is the player's Fact Book. */
  factsSeen: string[];
  /** Achievement id whose title shows under the rider's name. */
  title: string | null;
  /** Codex sets already paid out. */
  setsClaimed: string[];
  /** Achievements already announced. Missing on saves from before achievements. */
  achievements?: string[];
  /** Wing seats (CODE-badge) whose history was already replayed into this rider. */
  restoredSeats?: string[];
  /** True once copies hatched before evolution existed have been turned into stars. */
  starsBackfilled?: boolean;
  /** Season challenge progress by month (YYYY-MM). Missing on saves from before seasons. */
  seasonLog?: Record<string, SeasonLog>;
  /** Random key that lets a class follow this rider over time. Only its sha256 leaves the device. */
  classKey?: string;
  /** The class this rider's lessons and races count toward, if any, and their badge number in it. */
  classCode?: string;
  classBadge?: number;
  /** The badge's secret word, so this device can show the rider's own QR code. */
  classWord?: string;
  /** Whether classCode is a class or a family wing, as the server said. Only used for the usage counts. */
  wingKind?: 'class' | 'family';
  /** Finished lessons and races the class hasn't got yet (no Wi-Fi), oldest first. */
  classOutbox?: ClassOutboxItem[];
  /** The name the grown-up gave this rider in their wing. Shown on this device only. */
  wingName?: string;
  /** Days in a row with a race or lesson. Missing on saves from before streaks. */
  streak?: { last: string; days: number; best: number };
  /** Recent lessons, newest first, for the Progress and Family charts. */
  lessonLog?: LessonRecord[];
  /** Average of the first three races on each kind of input, and when the third one finished. */
  startSpeed?: Partial<Record<'keyboard' | 'touch', StartSpeed>>;
  /** True once this rider has opened the nest, so home stops pointing at it. */
  nestSeen?: boolean;
  /** Keys this rider has mastered (fast and accurate), for the one-time mastery reward. */
  keysMastered?: string[];
  /** How many "faster than usual" rewards were paid today. */
  improveDay?: { date: string; faster: number };
  /** Word challenge results by challenge id (after the 20 lessons). */
  challenges?: Record<string, LessonResult>;
  /** Math practice: each fact's box and due day (see game/drill.ts), and rounds played. */
  math?: DrillProgress;
  /** Spelling practice, the same way, by word. */
  spelling?: DrillProgress;
  /** A rider of the demo wing: everything unlocked to look around, never counted in usage. */
  demo?: boolean;
  /** Practice per day on this device, the last 60 days (game/dayLog.ts). */
  days?: DayEntry[];
}

export interface DrillProgress {
  log: Record<string, { b: number; d: string }>;
  rounds: number;
  /** Points earned before the rider had a dragon; the next dragon gets them. */
  bank?: number;
  /** The level picked last time. */
  level?: string;
  /** Spelling: misses on the words of the wing's spelling goals, and whether the wing has heard (game/goals.ts). */
  goalWords?: Record<string, { m: number; unsent?: boolean }>;
  /** Spelling: words missed or added by the rider, newest first (My tricky words). */
  tricky?: string[];
  /** Spelling: the words the rider typed in for their next test (My test), and the test day (YYYY-MM-DD). */
  test?: { words: string[]; day?: string };
  /** Spelling: units mastered, each a rune. */
  runes?: string[];
  /** Spelling: runes carved before the rider had a dragon; the next dragon wears them. */
  runeBank?: string[];
  /** Math: SmartScore and counts by skill id (game/smartScore.ts). */
  skills?: Record<string, { s: number; best: number; n: number; right: number; last: string; mastered?: string; fresh?: { n: number; day: string }; unsent?: boolean; secs?: number }>;
  /** Math: sticky spots by skill|kind (game/stickySpots.ts), and the last "needs a hand" moment, for the wing. */
  sticky?: StickyMap;
  help?: { at: number; why: HandWhy; skill: string; unsent?: boolean };
  /** Math: the grade tab picked last time. */
  grade?: string;
  /** Math: Meteor Defense best wave score, and whether calm mode (meteors wait) is on. */
  meteorBest?: number;
  calm?: boolean;
  /** What the rider's wing assigned (math skill ids, or spelling words), kept for offline play. */
  assigned?: { code: string; items: string[]; at: string | null; goals?: Array<{ id: string; kind: string; items: string[]; target: number; due: string | null; at: string }> };
  /** Math Just Play: the grade chip tapped, the warm-up's result and the climb since (game/mathClimb.ts). Stays on the device. */
  climb?: { x: number; top: number; start: string; placed: string; recent?: string[] };
  /** Math check-in (game/checkIn.ts): one in progress, and the last result (steps per area, next skills). */
  checkin?: { run?: CheckIn; chip?: string; last?: { day: string; areas: Record<AreaId, number>; next: string[]; unsent?: boolean } };
  /** Math quest map: chapters (path ids) already lit, and crests waiting for the first dragon (game/questMap.ts). */
  questLit?: string[];
  crestBank?: string[];
}

export interface StartSpeed {
  wpm: number;
  at: number;
}

/** A finished lesson or race waiting to reach the rider's class. */
export interface ClassOutboxItem {
  /** Random id made on the device, so the class stores it once however often it's sent. */
  id: string;
  /** When it was played. */
  at: number;
  code: string;
  badge: number;
  a: ActivityPost;
}

export interface LessonRecord {
  at: number;
  lesson: string;
  stars: number;
  /** Null in relaxed mode, which has no clock. */
  wpm: number | null;
  accuracy: number;
}

/** One month of a season: counts toward its three challenges. */
export interface SeasonLog {
  /** Which season ran that month. */
  season: string;
  races: number;
  wins: number;
  clean: number;
  perfect: number;
  keys: number;
  lessons: number;
  days: number;
  lastDay: string;
  /** Challenge numbers (0 to 2) already paid out. */
  paid: number[];
}

export interface SaveData {
  version: number;
  activeId: string | null;
  profiles: Profile[];
}

export const NAME_ADJECTIVES = ['Brave', 'Swift', 'Clever', 'Bright', 'Bold', 'Lucky', 'Mighty', 'Quiet', 'Sunny', 'Starry', 'Fierce', 'Gentle'];
export const NAME_NOUNS = ['Rider', 'Flyer', 'Keeper', 'Racer', 'Scout', 'Glider', 'Seeker', 'Ranger', 'Spark', 'Comet', 'Falcon', 'Ember'];

export function today(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function newId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function defaultSettings(): Settings {
  return { sound: true, reducedMotion: false, dyslexiaFont: false, largeText: false, showKeyboard: true, input: 'auto', relaxed: false, readingLevel: null };
}

/** A fresh profile starts with an Emberback egg that hatches quickly, for a first-session win. */
export function createProfile(name: string): Profile {
  return {
    id: newId(),
    name,
    createdAt: Date.now(),
    embers: 0,
    starsBackfilled: true,
    lessons: {},
    keyStats: {},
    totals: { correctKeys: 0, races: 0, lessons: 0, bestWpm: 0, bestTouchWpm: 0, minutes: 0, wins: 0, cleanRaces: 0, perfectRaces: 0, embersEarned: 0, playDays: 0 },
    nest: { tribe: 'emberback', warmth: 0, seed: Math.floor(Math.random() * 1e9) },
    basket: [],
    dragons: [],
    activeDragonId: null,
    unitsRewarded: [],
    races: [],
    daily: { date: today(), races: 0, lessons: 0 },
    lastBackupAt: Date.now(),
    settings: defaultSettings(),
    milestones: [],
    rivalsBeaten: [],
    decor: [],
    supporter: false,
    factsSeen: [],
    title: null,
    setsClaimed: [],
    achievements: [],
  };
}

export function emptySave(): SaveData {
  return { version: SAVE_VERSION, activeId: null, profiles: [] };
}

/** Fills in fields added after a save was written, so old saves keep working. */
export function migrate(raw: unknown): SaveData {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Partial<SaveData>;
  // One rider's damaged record must not take the other riders (or the whole game) down with it.
  const safe = (p: unknown): Profile | null => {
    try {
      return normalizeProfile(p);
    } catch {
      return null;
    }
  };
  const profiles = Array.isArray(data.profiles) ? data.profiles.map(safe).filter(Boolean) as Profile[] : [];
  return {
    version: SAVE_VERSION,
    activeId: profiles.some((p) => p.id === data.activeId) ? data.activeId ?? null : null,
    profiles: profiles.slice(0, MAX_PROFILES),
  };
}

export function normalizeProfile(raw: unknown): Profile | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<Profile>;
  if (typeof r.id !== 'string' || typeof r.name !== 'string') return null;
  const base = createProfile(r.name);
  // A field of the wrong kind (a damaged or hand-edited save) counts as missing, so the
  // rider still opens with everything else intact.
  const list = <T>(v: T[] | undefined): T[] => (Array.isArray(v) ? v.filter((x) => x !== null && x !== undefined) : []);
  const map = <T extends object>(v: T | undefined): T | undefined => (v && typeof v === 'object' && !Array.isArray(v) ? v : undefined);
  const races = list(r.races).filter((x) => typeof x === 'object');
  // Counters added later start from what the save still remembers.
  const old = map(r.totals) ?? ({} as Partial<Profile['totals']>);
  const totals = {
    ...base.totals,
    wins: races.filter((x) => x.place === 1).length,
    cleanRaces: races.filter((x) => x.accuracy >= 0.98).length,
    perfectRaces: races.filter((x) => x.accuracy >= 1).length,
    embersEarned: typeof r.embers === 'number' ? r.embers : 0,
    playDays: old.races || old.lessons ? 1 : 0,
    ...old,
  };
  const p = {
    ...base,
    ...r,
    totals,
    daily: { ...base.daily, ...(map(r.daily) ?? {}) },
    settings: { ...base.settings, ...(map(r.settings) ?? {}) },
    nest: r.nest === undefined ? base.nest : r.nest === null ? null : (map(r.nest) ?? base.nest),
    lessons: map(r.lessons) ?? {},
    keyStats: map(r.keyStats) ?? {},
    basket: list(r.basket).filter((x) => typeof x === 'string'),
    dragons: backfillStars(list(r.dragons).filter((d) => typeof d === 'object' && typeof d.id === 'string'), r.starsBackfilled === true),
    starsBackfilled: true,
    unitsRewarded: list(r.unitsRewarded),
    races,
    milestones: list(r.milestones),
    rivalsBeaten: list(r.rivalsBeaten),
    decor: list(r.decor),
    math: map(r.math),
    spelling: map(r.spelling),
    supporter: r.supporter ?? false,
    supporterCode: typeof r.supporterCode === 'string' ? r.supporterCode : undefined,
    factsSeen: Array.isArray(r.factsSeen) ? r.factsSeen.filter((id) => typeof id === 'string') : [],
    title: typeof r.title === 'string' ? r.title : null,
    setsClaimed: Array.isArray(r.setsClaimed) ? r.setsClaimed.filter((id) => typeof id === 'string') : [],
    achievements: Array.isArray(r.achievements) ? r.achievements.filter((id) => typeof id === 'string') : undefined,
    classKey: typeof r.classKey === 'string' && /^[0-9a-f]{32}$/.test(r.classKey) ? r.classKey : undefined,
    classCode: typeof r.classCode === 'string' && /^[A-Z]{6}$/.test(r.classCode) ? r.classCode : undefined,
    classBadge: Number.isInteger(r.classBadge) && r.classBadge! >= 1 && r.classBadge! <= 99 ? r.classBadge : undefined,
    classWord: typeof r.classWord === 'string' && /^[A-Z]{3,5}$/.test(r.classWord) ? r.classWord : undefined,
    classOutbox: cleanOutbox(r.classOutbox),
    wingName: typeof r.wingName === 'string' && r.wingName.trim() ? r.wingName.trim().slice(0, 40) : undefined,
    streak: r.streak && typeof r.streak.last === 'string' && Number.isInteger(r.streak.days) && r.streak.days > 0 ? { last: r.streak.last, days: r.streak.days, best: Number.isInteger(r.streak.best) ? Math.max(r.streak.best, r.streak.days) : r.streak.days } : undefined,
    startSpeed: cleanStartSpeed(r.startSpeed),
    lessonLog: Array.isArray(r.lessonLog) ? r.lessonLog.filter((x) => x && Number.isFinite(x.at) && Number.isFinite(x.accuracy) && (x.wpm === null || Number.isFinite(x.wpm))).slice(0, LESSON_LOG_MAX) : undefined,
    nestSeen: r.nestSeen === true ? true : undefined,
    demo: r.demo === true ? true : undefined,
    challenges: r.challenges && typeof r.challenges === 'object' ? Object.fromEntries(Object.entries(r.challenges).filter(([k, v]) => /^C-[a-z]+-[123]$/.test(k) && v && Number.isInteger(v.stars))) : undefined,
    keysMastered: Array.isArray(r.keysMastered) ? [...new Set(r.keysMastered.filter((k) => typeof k === 'string' && k.length === 1))] : undefined,
    restoredSeats: Array.isArray(r.restoredSeats) ? r.restoredSeats.filter((x) => typeof x === 'string' && /^[A-Z]{6}-\d{1,2}$/.test(x)) : undefined,
    improveDay: r.improveDay && typeof r.improveDay.date === 'string' && Number.isInteger(r.improveDay.faster) ? { date: r.improveDay.date, faster: Math.max(0, r.improveDay.faster) } : undefined,
  } as Profile;
  return starglintDragon(p);
}

/** The most results a device keeps waiting for the class. */
export const OUTBOX_MAX = 200;

function cleanOutbox(raw: unknown): ClassOutboxItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const ok = raw.filter(
    (x): x is ClassOutboxItem =>
      !!x && typeof x.id === 'string' && /^[0-9a-f-]{36}$/.test(x.id) && Number.isFinite(x.at) && typeof x.code === 'string' && /^[A-Z]{6}$/.test(x.code) &&
      Number.isInteger(x.badge) && x.badge >= 1 && x.badge <= 99 && !!x.a && typeof x.a.kind === 'string' && Number.isFinite(x.a.accuracy),
  );
  return ok.length ? ok.slice(-OUTBOX_MAX) : undefined;
}

function cleanStartSpeed(raw: Profile['startSpeed']): Profile['startSpeed'] {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: NonNullable<Profile['startSpeed']> = {};
  for (const k of ['keyboard', 'touch'] as const) {
    const v = raw[k];
    if (v && Number.isFinite(v.wpm) && v.wpm >= 0 && Number.isFinite(v.at) && v.at > 0) out[k] = { wpm: v.wpm, at: v.at };
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * Starglint used to be a skin any dragon could wear (first called Starfire). Now it is
 * one dragon of its own: other dragons go back to their tribe look, and a rider who was
 * flying in the skin flies the Starglint dragon instead.
 */
function starglintDragon(p: Profile): Profile {
  const active = p.dragons.find((d) => d.id === p.activeDragonId);
  const wasWearing = !!active && !!active.skin && !isStarglint(active);
  for (const d of p.dragons) if (!isStarglint(d)) delete d.skin;
  const own = ensureStarglint(p);
  if (own && active && wasWearing) {
    // Keep the size the rider was used to seeing.
    own.xp = Math.max(own.xp, active.xp);
    p.activeDragonId = own.id;
  }
  return p;
}

/**
 * Before evolution, a repeated look hatched as a separate dragon. Those riders get
 * the stars they would have earned: the most grown dragon of each look gains one
 * star per extra copy. The copies stay, so no named dragon ever disappears.
 */
function backfillStars(dragons: OwnedDragon[], done: boolean): OwnedDragon[] {
  if (done) return dragons;
  const byLook = new Map<string, OwnedDragon[]>();
  for (const d of dragons) {
    if (isStarglint(d)) continue;
    const k = `${d.tribe}:${d.palette}:${d.marking ?? 0}`;
    byLook.set(k, [...(byLook.get(k) ?? []), d]);
  }
  for (const group of byLook.values()) {
    if (group.length < 2) continue;
    const holder = group.reduce((a, b) => (b.xp > a.xp ? b : a));
    holder.stars = Math.min(4, Math.max(holder.stars ?? 0, group.length - 1));
  }
  return dragons;
}

const DB_NAME = 'keyflame';
const STORE = 'saves';
const KEY = 'main';
export const LS_KEY = 'keyflame-save';

// One connection for the whole visit. Opening a new one on every save (and never closing
// it) piled up connections, which Safari handles badly.
let dbOpen: Promise<IDBDatabase> | null = null;
function openDb(): Promise<IDBDatabase> {
  dbOpen ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => {
      const db = req.result;
      // Let the connection go if it closes or another tab upgrades the database.
      db.onclose = () => (dbOpen = null);
      db.onversionchange = () => (db.close(), (dbOpen = null));
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  }).catch((e) => {
    dbOpen = null;
    throw e;
  });
  return dbOpen;
}

/**
 * Gives up on a database step that never answers. Safari sometimes leaves an open or a
 * read hanging for good, and the game would sit on its loading screen for ever.
 */
function inTime<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      // The stuck connection is no use to later saves either: let the next one try afresh.
      dbOpen = null;
      reject(new Error('IndexedDB did not answer'));
    }, ms);
    work.then(
      (v) => (clearTimeout(timer), resolve(v)),
      (e) => (clearTimeout(timer), reject(e)),
    );
  });
}

/** Drops the open connection, so the next read or write opens a new one (tests swap the database). */
export function forgetDb(): void {
  dbOpen = null;
}

async function idbGet(): Promise<unknown> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(KEY);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.onabort = () => reject(tx.error);
  });
}

/**
 * Writes the save. Answers with the copy it wrote over when that copy is newer than
 * `known` (a save this page never saw: another tab's, or one a slow database only now
 * gave up), so the caller can set it aside instead of losing it.
 */
async function idbPut(value: SaveData, known: number): Promise<unknown> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    let unseen: unknown = null;
    const before = store.get(KEY);
    before.onsuccess = () => {
      if (stampOf(before.result) > known) unseen = before.result;
    };
    store.put(value, KEY);
    tx.oncomplete = () => resolve(unseen);
    tx.onerror = () => reject(tx.error);
    // A full disk aborts the write without an error event.
    tx.onabort = () => reject(tx.error);
  });
}

const stampOf = (raw: unknown): number => {
  const t = raw && typeof raw === 'object' ? (raw as { writtenAt?: unknown }).writtenAt : undefined;
  return typeof t === 'number' ? t : 0;
};

/** The writtenAt stamp of the copy loadSave picked last (0 for a fresh save). */
let loadedStamp = 0;
export const loadedSaveStamp = (): number => loadedStamp;

/** The writtenAt stamp inside a save as stored in localStorage (0 if unreadable). */
export function saveStampOf(json: string | null): number {
  try {
    return json ? stampOf(JSON.parse(json)) : 0;
  } catch {
    return 0;
  }
}

/** Where a save the game could not read is kept, so starting over never erases it. */
export const RESCUE_KEY = 'keyflame-save-rescue';
const RESCUE_KEEP_MS = 30 * 864e5;
/** How long a load waits for IndexedDB when localStorage already has a save, and when it has none. */
const DB_WAIT_MS = 2500;
const DB_WAIT_ALONE_MS = 15000;

/**
 * Picks the save to play from the copies a device holds (localStorage and IndexedDB), newest
 * first. A copy that will not read, or that loses riders when read, gives way to the other
 * one if that one reads cleanly. `damaged` is the newest copy that did not read cleanly.
 */
export function pickSave(copies: unknown[]): { save: SaveData; stamp: number; damaged: unknown } {
  const read = copies
    .filter((raw) => raw !== null && raw !== undefined)
    .map((raw, i) => {
      const had = raw && typeof raw === 'object' && Array.isArray((raw as Partial<SaveData>).profiles) ? (raw as SaveData).profiles.length : -1;
      let save: SaveData | null = null;
      try {
        save = migrate(raw);
      } catch {
        // Unreadable: fall through to the other copy.
      }
      // A copy that drops a dragon in the reading is not sound either: an older copy that keeps
      // every dragon wins, and the newer one is set aside word for word (no hatch is ever lost).
      return { raw, i, save, stamp: stampOf(raw), sound: !!save && had >= 0 && save.profiles.length === Math.min(had, MAX_PROFILES) && readWhole(raw, save) };
    })
    // Newest first; on a tie the earlier copy (localStorage, which every save writes first).
    .sort((a, b) => b.stamp - a.stamp || a.i - b.i);
  const damaged = read.find((c) => !c.sound)?.raw ?? null;
  const best = read.find((c) => c.sound) ?? [...read].sort((a, b) => (b.save?.profiles.length ?? -1) - (a.save?.profiles.length ?? -1))[0];
    // The copy played may itself have lost a dragon in the reading: that is damage to set aside too.
  const whole = !!best?.save && readWhole(best.raw, best.save);
  return { save: best?.save ?? emptySave(), stamp: best ? best.stamp : 0, damaged: best?.sound && read[0] === best ? (whole ? null : best.raw) : damaged };
}

/** True when reading a stored copy kept every dragon of the riders it kept. */
function readWhole(raw: unknown, save: SaveData): boolean {
  const before = (raw as Partial<SaveData> | null)?.profiles;
  if (!Array.isArray(before)) return false;
  return save.profiles.every((p) => {
    const was = before.find((x) => x && typeof x === 'object' && (x as Profile).id === p.id) as Partial<Profile> | undefined;
    // Only losses count: reading may add a dragon (the supporter's own) but never drops one.
    return !Array.isArray(was?.dragons) || p.dragons.length >= was.dragons.length;
  });
}

interface Rescue {
  at: number;
  save: string;
}

function readRescues(): Rescue[] {
  try {
    const kept = JSON.parse(localStorage.getItem(RESCUE_KEY) ?? 'null') as unknown;
    // Older versions kept one copy, not a list.
    const all = Array.isArray(kept) ? kept : kept ? [kept] : [];
    return all.filter((r): r is Rescue => !!r && typeof r.at === 'number' && typeof r.save === 'string' && Date.now() - r.at < RESCUE_KEEP_MS);
  } catch {
    return [];
  }
}

/**
 * Keeps a save that would not read (or that was about to be written over unseen), word for
 * word. Two are kept for 30 days: the first one set aside, which is never pushed out by a
 * later one, and the latest.
 */
function keepRescue(text: string): void {
  try {
    const kept = readRescues();
    if (kept.some((r) => r.save === text)) return;
    localStorage.setItem(RESCUE_KEY, JSON.stringify([...kept.slice(0, 1), { at: Date.now(), save: text }]));
  } catch {
    // No room or no storage: nothing more can be done here.
  }
}

function keepRescueOf(raw: unknown): void {
  try {
    keepRescue(JSON.stringify(raw));
  } catch {
    // Not something JSON can hold; leave it.
  }
}

/**
 * The riders in the saves set aside on this device, newest first, for a grown-up to bring
 * back. `riders` is empty for a copy too damaged to read (its text is still kept).
 */
export function rescuedSaves(): { at: number; riders: Profile[] }[] {
  return readRescues()
    .map((r) => {
      try {
        return { at: r.at, riders: migrate(JSON.parse(r.save)).profiles };
      } catch {
        return { at: r.at, riders: [] };
      }
    })
    .sort((a, b) => b.at - a.at);
}

/** The newest save this page has read or written: anything newer in storage is not its own. */
let knownStamp = 0;
/** False until the database has answered once: until then a save may sit in it unseen, whatever its stamp. */
let sawDb = false;
/** The stamps of the saves this page wrote. */
const wrote = new Set<number>();
let onLate: ((late: SaveData) => void) | null = null;
/**
 * Called if the database answers only after the game gave up waiting for it and started
 * without its save. The late save is already set aside; the game can take its riders in.
 */
export function onLateSave(fn: ((late: SaveData) => void) | null): void {
  onLate = fn;
}

function lateArrived(raw: unknown): void {
  // Not this page's own save read back, and not one older than what it opened with.
  if (!raw || wrote.has(stampOf(raw)) || (loadedStamp > 0 && stampOf(raw) <= loadedStamp)) return;
  keepRescueOf(raw);
  try {
    const late = migrate(raw);
    if (late.profiles.length) onLate?.(late);
  } catch {
    // Unreadable: the set-aside copy is all there is.
  }
}

export async function loadSave(): Promise<SaveData> {
  let fromDb: unknown = null;
  let fromLs: unknown = null;
  let lsText: string | null = null;
  let lsBroken = false;
  try {
    lsText = localStorage.getItem(LS_KEY);
    if (lsText) fromLs = JSON.parse(lsText);
  } catch {
    // Corrupt or blocked; the IndexedDB copy may still be good.
    lsBroken = !!lsText;
  }
  const reading = idbGet();
  let gaveUp = false;
  try {
    fromDb = await inTime(reading, fromLs ? DB_WAIT_MS : DB_WAIT_ALONE_MS);
  } catch {
    // IndexedDB unavailable (private mode in some browsers) or not answering; fall through.
    gaveUp = true;
  }
  sawDb = !gaveUp;
  // localStorage is written first and at once, so after a quick reload it can be newer than
  // IndexedDB (whose write may not have finished). The newer copy wins; on a tie,
  // localStorage, since every save writes it first.
  const { save, stamp, damaged } = pickSave([fromLs, fromDb]);
  loadedStamp = stamp;
  knownStamp = stamp;
  // The next save writes over both copies, so a copy that did not read is set aside first.
  if (lsBroken && lsText) keepRescue(lsText);
  else if (damaged) keepRescueOf(damaged);
  // A database that answers after all may hold the real save (localStorage was empty, or
  // full when that save was written). The next write would erase it unseen.
  if (gaveUp) reading.then(lateArrived, () => undefined);
  return save;
}

// Safari clears a website's saved data after 7 days without a visit unless it is opened
// from the Home Screen. Asking for persistent storage once a rider is saved keeps the save
// wherever the browser allows it (Chrome, Edge, Firefox, Safari 17+ for installed sites).
let askedPersist = false;
function askPersist(data: SaveData): void {
  if (askedPersist || !data.profiles.length) return;
  askedPersist = true;
  try {
    void navigator.storage?.persist?.().catch(() => false);
  } catch {
    // Not offered here: nothing to do.
  }
}

/** True when the last save reached neither localStorage nor IndexedDB (private mode, storage off or full). */
let saveBlocked = false;
export const savesBlocked = (): boolean => saveBlocked;

export async function writeSave(data: SaveData): Promise<void> {
  askPersist(data);
  const copy = { ...(JSON.parse(JSON.stringify(data)) as SaveData), writtenAt: Date.now() };
  // Saves from before stamps were added count as stamp 0, so -1 catches those too.
  const known = sawDb || knownStamp > 0 ? knownStamp : -1;
  knownStamp = Math.max(knownStamp, copy.writtenAt);
  wrote.add(copy.writtenAt);
  // localStorage first: it is written before this returns, so a reload right after a save
  // (say, just after "Keep me") can't lose it.
  let lsKept = true;
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(copy));
  } catch {
    // Storage full or blocked; IndexedDB below may still work.
    lsKept = false;
  }
  let dbKept = false;
  try {
    const unseen = await inTime(idbPut(copy, known), DB_WAIT_ALONE_MS);
    dbKept = true;
    // The first word from a database that was too slow to load from: what it held is the
    // save this visit should have opened with.
    if (unseen && !sawDb) lateArrived(unseen);
    else if (unseen) keepRescueOf(unseen);
    sawDb = true;
    // An old copy left in a full localStorage would be loaded as if it were the save the
    // next time the database is slow to answer, and then written over the real one.
    if (!lsKept && saveStampOf(localStorage.getItem(LS_KEY)) < copy.writtenAt) localStorage.removeItem(LS_KEY);
  } catch {
    // ignore, localStorage above still keeps a copy
  }
  saveBlocked = !lsKept && !dbKept;
}

// Backup codes let a kid move progress to another device without an account.

function toBase64Url(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function exportBackupCode(profile: Profile): string {
  return 'KF1-' + toBase64Url(JSON.stringify(profile));
}

export function importBackupCode(code: string): Profile | null {
  const trimmed = code.trim().replace(/\s+/g, '');
  if (!trimmed.startsWith('KF1-')) return null;
  try {
    return normalizeProfile(JSON.parse(fromBase64Url(trimmed.slice(4))));
  } catch {
    return null;
  }
}
