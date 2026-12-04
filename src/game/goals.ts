import { cleanSkills, safeWords } from './assignments';
import { skillById } from './mathSkills/catalog';

// Goals from a wing's teacher (or grown-up): skills, a Path or spelling words, a target, and maybe
// a day it's for. Pure rules shared by the teacher's board and the kid's device.
//
// Kids never see a countdown, "late", their group or anyone else's goals. A goal counts as reached
// from the best score, so a later dip never takes it away.

/** Kinds this version understands. Others (from newer teachers' devices) are skipped. */
export const GOAL_KINDS = ['math', 'path', 'spell'] as const;
export type GoalKind = (typeof GOAL_KINDS)[number];
export const knownKind = (k: string): k is GoalKind => (GOAL_KINDS as readonly string[]).includes(k);

/** Target chips the teacher picks from. */
export const MATH_TARGETS = [70, 80, 90, 100] as const;
export const SPELL_TARGETS = [50, 80, 100] as const;
export const DEFAULT_TARGET = { math: 80, path: 80, spell: 100 } as const;
export const MAX_GOALS = 30;

export interface GoalLike {
  id: string;
  kind: string;
  items: string[];
  target: number;
  due: string | null;
  at?: string;
  created_at?: string;
}

export type GoalStatus = 'new' | 'working' | 'reached';

/** One kid's results on a goal's items: best SmartScore per skill, or for words whether known. */
export interface KidResults {
  best: (skill: string) => number | undefined;
  /** Spelling: whether the word is known (right on two different days), or undefined if never tried. */
  known?: (word: string) => boolean | undefined;
}

/** How many of the goal's items are reached, and how many were tried at all. */
export function goalProgress(g: GoalLike, r: KidResults): { done: number; tried: number; total: number } {
  let done = 0;
  let tried = 0;
  for (const it of g.items) {
    if (g.kind === 'spell') {
      const k = r.known?.(it);
      if (k !== undefined) tried++;
      if (k) done++;
    } else {
      const b = r.best(it);
      if (b !== undefined) tried++;
      if (b !== undefined && b >= g.target) done++;
    }
  }
  return { done, tried, total: g.items.length };
}

/** Not started, working, or reached. Spelling is reached when the known share meets the target. */
export function goalStatus(g: GoalLike, r: KidResults): GoalStatus {
  const p = goalProgress(g, r);
  if (!p.tried) return 'new';
  const reached = g.kind === 'spell' ? p.done * 100 >= g.target * p.total : p.done === p.total;
  return reached ? 'reached' : 'working';
}

/** Kid order: not reached first, then the soonest day (no day last), then newest. */
export function kidOrder<T extends GoalLike>(goals: T[], r: KidResults): T[] {
  const key = (g: T): [number, string, string] => [goalStatus(g, r) === 'reached' ? 1 : 0, g.due ?? '9999-12-31', g.at ?? g.created_at ?? ''];
  return [...goals].sort((a, b) => {
    const [x, y] = [key(a), key(b)];
    return x[0] - y[0] || x[1].localeCompare(y[1]) || y[2].localeCompare(x[2]);
  });
}

/** Skills still to work on for Just Play's mix: from unreached math goals, soonest day first. */
export function goalSkills(goals: GoalLike[], r: KidResults): string[] {
  const out: string[] = [];
  for (const g of kidOrder(goals, r)) {
    if (g.kind === 'spell' || !knownKind(g.kind)) continue;
    for (const it of g.items) {
      const b = r.best(it);
      if ((b === undefined || b < g.target) && !out.includes(it)) out.push(it);
    }
  }
  return out;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const parseDay = (iso: string): Date => {
  // Servers may send "2026-12-07" or "2026-12-07T00:00:00Z": the day is the first ten characters.
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const isoDay = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * The plain label a kid sees: "For today", "For tomorrow", "For Friday" (within a week) or
 * "For Dec 12". Null once the day has passed: no "late", no countdown.
 */
export function kidDayLabel(due: string | null, now: Date): string | null {
  if (!due) return null;
  const day = parseDay(due);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((day.getTime() - today.getTime()) / 864e5);
  if (diff < 0) return null;
  if (diff === 0) return 'For today';
  if (diff === 1) return 'For tomorrow';
  if (diff < 7) return `For ${DAY_NAMES[day.getDay()]}`;
  return `For ${MONTHS[day.getMonth()]} ${day.getDate()}`;
}

/** The teacher's label: the same, but a past day reads "was for Fri" (muted on screen). */
export function teacherDayLabel(due: string | null, now: Date): string | null {
  if (!due) return null;
  const kid = kidDayLabel(due, now);
  if (kid) return kid;
  const day = parseDay(due);
  return `was for ${DAY_NAMES[day.getDay()].slice(0, 3)} ${MONTHS[day.getMonth()]} ${day.getDate()}`;
}

/** The next school days (Monday to Friday) after today, for the teacher's "For" chips. */
export function nextSchoolDays(now: Date, n = 5): Array<{ iso: string; label: string }> {
  const out: Array<{ iso: string; label: string }> = [];
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  while (out.length < n) {
    d.setDate(d.getDate() + 1);
    const wd = d.getDay();
    if (wd === 0 || wd === 6) continue;
    out.push({ iso: isoDay(d), label: out.length === 0 && Math.round((d.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 864e5) === 1 ? 'Tomorrow' : DAY_NAMES[wd].slice(0, 3) });
  }
  return out;
}

/** Counts for the teacher's board: how many kids haven't started, are working, or reached it. */
export function boardCounts(statuses: GoalStatus[]): Record<GoalStatus, number> {
  const c: Record<GoalStatus, number> = { new: 0, working: 0, reached: 0 };
  for (const s of statuses) c[s]++;
  return c;
}

/** Score band for a board cell: none, low (<50), mid (<target), at target. */
export function scoreBand(best: number | undefined, target: number): 'none' | 'low' | 'mid' | 'done' {
  if (best === undefined) return 'none';
  if (best >= target) return 'done';
  return best < 50 ? 'low' : 'mid';
}

/** "1 h 5 min", "12 min", "under a minute": time on the goal's skills, for the teacher. */
export function timeLabel(secs: number): string {
  if (secs < 60) return secs ? 'under a minute' : '—';
  const m = Math.round(secs / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

/** A kid on the teacher's roster (names stay on the teacher's device). */
export interface Kid {
  id: string;
  badge: number;
  name: string;
}

/** Who a goal is for, as the kids on this device's roster. */
export function goalKids(g: { badges: number[] | null; group_id: string | null }, kids: Kid[], groups: Array<{ id: string; badges: number[] }>): Kid[] {
  if (g.badges) return kids.filter((k) => g.badges!.includes(k.badge));
  if (g.group_id) {
    const gr = groups.find((x) => x.id === g.group_id);
    return gr ? kids.filter((k) => gr.badges.includes(k.badge)) : [];
  }
  return kids;
}

/** A short name for a goal: its first skill or word, and how many more. */
export function goalTitle(g: { kind: string; items: string[] }): string {
  const first = g.kind === 'spell' ? g.items[0] : (skillById(g.items[0])?.title ?? g.items[0]);
  const icon = g.kind === 'spell' ? '🔤' : '🔢';
  return `${icon} ${first}${g.items.length > 1 ? ` + ${g.items.length - 1} more` : ''}`;
}

/** Goals checked again on the kid's device: known kinds, real skill ids, kid-safe words, sane targets. */
export function cleanGoals(goals: readonly KidGoalIn[]): KidGoalIn[] {
  return goals
    .filter((g) => g && typeof g.id === 'string' && knownKind(g.kind) && Array.isArray(g.items))
    .map((g) => ({
      id: g.id,
      kind: g.kind,
      items: g.kind === 'spell' ? safeWords(g.items) : cleanSkills(g.items),
      target: Math.max(50, Math.min(100, Math.round(Number(g.target) || 100))),
      due: typeof g.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(g.due) ? g.due : null,
      at: String(g.at ?? ''),
    }))
    .filter((g) => g.items.length > 0);
}


/** A goal as a kid's device keeps it. */
export interface KidGoalIn {
  id: string;
  kind: string;
  items: string[];
  target: number;
  due: string | null;
  at: string;
}

/** Words of the kid's spelling goals the device keeps results for (more are left out). */
export const GOAL_WORDS_MAX = 120;

/**
 * Notes a spelling answer for the wing: only words in the kid's own spelling goals count. The box
 * comes from the drill log when it is sent; here the miss count grows and the word is marked to send.
 */
export function noteGoalWord(
  st: { assigned?: { goals?: Array<{ kind: string; items: string[] }> }; goalWords?: Record<string, { m: number; unsent?: boolean }> },
  word: string,
  missed: boolean,
): void {
  const goals = st.assigned?.goals;
  if (!goals?.some((g) => g.kind === 'spell' && g.items.includes(word))) return;
  const all = (st.goalWords ??= {});
  if (!all[word] && Object.keys(all).length >= GOAL_WORDS_MAX) return;
  const rec = (all[word] ??= { m: 0 });
  if (missed) rec.m++;
  rec.unsent = true;
}

/** A spelling word's box counts as known from 2 (right on two different days, runeTower.ts). */
export const KNOWN_WORD_BOX = 2;
