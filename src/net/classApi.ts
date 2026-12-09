// Class codes and the class board, through the KeyFlame Supabase project's functions.
// The public key can call these functions and nothing else on the class tables.

import { CONFIG } from '../config';
import { classRiderName } from '../game/classroom';
import { cleanWeekGoal, type WeekGoalState } from '../game/classGoal';

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch(`${CONFIG.supabaseUrl}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: CONFIG.feedbackKey, Authorization: `Bearer ${CONFIG.feedbackKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`${fn} failed: ${res.status}`);
  return (await res.json()) as T;
}

export interface TeacherClass {
  code: string;
  /** Lets this device clear the board. It never leaves the teacher's device. */
  key: string;
}

export async function createClass(kind: 'class' | 'family' = 'class'): Promise<TeacherClass> {
  // create_wing also stores the kind; create_class is the older function, kept as a fallback.
  const rows = await rpc<Array<{ class_code: string; teacher_key: string }>>('create_wing', { p_kind: kind }).catch(() =>
    rpc<Array<{ class_code: string; teacher_key: string }>>('create_class'),
  );
  return { code: rows[0].class_code, key: rows[0].teacher_key };
}

/** Marks a wing made before the server knew family wings from classes. */
export function setWingKind(t: TeacherClass, kind: 'class' | 'family'): Promise<boolean> {
  return rpc<boolean>('set_wing_kind', { p_code: t.code, p_key: t.key, p_kind: kind });
}

/** Whether a code belongs to a class or a family wing, for the usage counts. Null when there's no such wing. */
export function wingKind(code: string): Promise<'class' | 'family' | null> {
  return rpc<'class' | 'family' | null>('wing_kind', { p_code: code });
}

export function joinClass(code: string): Promise<boolean> {
  return rpc<boolean>('join_class', { p_code: code });
}

export interface BoardRow {
  rider: string;
  best_wpm: number;
  best_accuracy: number;
  races: number;
  wins: number;
  touch: boolean;
}

export function classBoard(code: string): Promise<BoardRow[]> {
  return rpc<BoardRow[]>('class_board', { p_code: code });
}

/** The board with badge numbers, for the teacher's device only. */
export function teacherBoard(t: TeacherClass): Promise<Array<BoardRow & { badge: number | null }>> {
  return rpc('teacher_board', { p_code: t.code, p_key: t.key });
}

export function clearClassBoard(t: TeacherClass): Promise<boolean> {
  return rpc<boolean>('clear_class_board', { p_code: t.code, p_key: t.key });
}

/** The teacher records a race for everyone, so kids' devices can check it really came from the teacher (KF-06). */
export function startClassRace(t: TeacherClass, raceId: string, racers: string[]): Promise<boolean> {
  return rpc<boolean>('start_class_race', { p_code: t.code, p_key: t.key, p_race_id: raceId, p_racers: racers });
}

/** True when the teacher started this race in the last two minutes with this member in it. */
export function classRaceOk(code: string, raceId: string, member: string): Promise<boolean> {
  return rpc<boolean>('class_race_ok', { p_code: code, p_race_id: raceId, p_member: member });
}

// ---------- Following riders over time ----------

/** What the server says about a rider and the class: in it, no such class, removed by the teacher, or posting too fast. */
export type RiderStatus = 'ok' | 'none' | 'removed' | 'slow';

/** A badge number the teacher gave a kid, and this device's key for riding as it. */
export interface ClassSeat {
  code: string;
  badge: number;
  key: string;
  name: string;
}

/** ok, no such class, wrong word, too many wrong words lately, or (a check-in) this device no longer rides as the badge. */
export type JoinStatus = 'ok' | 'none' | 'wrong' | 'locked' | 'removed';

/**
 * Opens the class as a badge. A new device needs the badge's secret word (its place in the
 * word list); a null word is a check-in with a remembered badge, which never claims one.
 */
export function joinBadge(seat: ClassSeat, word: number | null): Promise<JoinStatus> {
  return rpc<JoinStatus>('join_badge', { p_code: seat.code, p_badge: seat.badge, p_word: word, p_rider_key: seat.key, p_name: seat.name });
}

/** True when this device rides as a badge of a demo wing (one that unlocks everything to look around). */
export function isDemoWing(seat: ClassSeat): Promise<boolean> {
  return rpc<boolean>('demo_wing', { p_code: seat.code, p_badge: seat.badge, p_rider_key: seat.key });
}

export interface ActivityPost {
  /** placement is the one-minute typing check; lesson is then the last lesson it opened. */
  kind: 'lesson' | 'race' | 'class' | 'placement';
  lesson?: string;
  stars?: number;
  /** Left out for relaxed lessons, which have no clock. */
  wpm: number | null;
  accuracy: number;
  place?: number;
  racers?: number;
  touch: boolean;
}

/**
 * One finished lesson, race or placement check. A class race also goes on the class board.
 * The id is made on the device, so sending the same result twice stores it once; at is when
 * it was played, so a result sent late still lands on the right day.
 */
export function postClassActivity(seat: ClassSeat, a: ActivityPost, id: string, at: number): Promise<RiderStatus> {
  return rpc<RiderStatus>('post_class_activity', {
    p_code: seat.code,
    p_badge: seat.badge,
    p_rider_key: seat.key,
    p_name: seat.name,
    p_kind: a.kind,
    p_lesson: a.lesson ?? null,
    p_stars: a.stars ?? null,
    p_wpm: a.wpm === null ? null : Math.min(250, Math.max(0, a.wpm)),
    p_accuracy: Math.min(1, Math.max(0, a.accuracy)),
    p_place: a.place === undefined ? null : Math.min(40, a.place),
    p_racers: a.racers === undefined ? null : Math.min(40, a.racers),
    p_touch: a.touch,
    p_id: id,
    p_at: new Date(at).toISOString(),
  });
}

export interface RiderRow {
  id: string;
  badge: number;
  name: string;
  joined_at: string;
  last_seen: string;
  lessons_passed: number;
  lessons: number;
  races: number;
  class_races: number;
  wins: number;
  best_wpm: number | null;
  recent_wpm: number | null;
  prev_wpm: number | null;
  recent_accuracy: number | null;
  touch: boolean | null;
  active_days: number;
  /** The last lesson a placement check opened, if the rider took one. */
  placed: string | null;
}

export interface ActivityRow {
  kind: ActivityPost['kind'];
  lesson: string | null;
  stars: number | null;
  wpm: number | null;
  accuracy: number;
  place: number | null;
  racers: number | null;
  touch: boolean;
  created_at: string;
}

export interface WeekRow {
  week: string;
  riders: number;
  sessions: number;
  avg_wpm: number | null;
  avg_accuracy: number;
}

export function teacherRiders(t: TeacherClass): Promise<RiderRow[]> {
  // Rider names are two preset words; anything else that got stored shows as "Rider".
  return rpc<RiderRow[]>('teacher_riders', { p_code: t.code, p_key: t.key }).then((rows) => rows.map((r) => ({ ...r, name: classRiderName(r.name ?? '') })));
}

export function teacherRiderActivity(t: TeacherClass, riderId: string): Promise<ActivityRow[]> {
  return rpc<ActivityRow[]>('teacher_rider_activity', { p_code: t.code, p_key: t.key, p_rider: riderId });
}

export function teacherWeeks(t: TeacherClass): Promise<WeekRow[]> {
  return rpc<WeekRow[]>('teacher_weeks', { p_code: t.code, p_key: t.key });
}

export function removeRider(t: TeacherClass, riderId: string): Promise<boolean> {
  return rpc<boolean>('teacher_remove_rider', { p_code: t.code, p_key: t.key, p_rider: riderId });
}

/** A new code for the same class. Null when this device isn't the class's teacher. */
export function newClassCode(t: TeacherClass): Promise<string | null> {
  return rpc<string | null>('teacher_new_code', { p_code: t.code, p_key: t.key });
}

// ---------- The teacher's locked backup ----------

export function saveVault(t: TeacherClass, salt: string, proof: string, vault: string): Promise<boolean> {
  return rpc<boolean>('teacher_save_vault', { p_code: t.code, p_key: t.key, p_salt: salt, p_proof: proof, p_vault: vault });
}

export function vaultSalt(code: string): Promise<string | null> {
  return rpc<string | null>('class_vault_salt', { p_code: code });
}

/** The locked backup for the right password proof, else null. Throws after too many tries. */
export function restoreVault(code: string, proof: string): Promise<string | null> {
  return rpc<string | null>('teacher_restore', { p_code: code, p_proof: proof });
}

/** What a wing works on in Math and Spelling. */
export interface Assignments {
  math: string[];
  words: string[];
  at: string | null;
}

/** The teacher (or grown-up) sets the wing's math skills and spelling words. */
export function setAssignments(t: TeacherClass, math: string[], words: string[]): Promise<boolean> {
  return rpc<boolean>('teacher_set_assignments', { p_code: t.code, p_key: t.key, p_math: math, p_words: words });
}

/** What the wing works on, or null when there is no such wing. */
export function classAssignments(code: string): Promise<Assignments | null> {
  return rpc<Assignments | null>('class_assignments', { p_code: code });
}

/** A kid's device reports one skill's SmartScore. */
export function postSkillScore(seat: ClassSeat, skill: string, score: number, best: number, answered: number): Promise<RiderStatus> {
  return rpc<RiderStatus>('post_skill_score', { p_code: seat.code, p_badge: seat.badge, p_rider_key: seat.key, p_skill: skill, p_score: score, p_best: best, p_answered: answered });
}

export interface SkillScoreRow {
  rider_id: string;
  skill: string;
  score: number;
  best: number;
  answered: number;
  updated_at: string;
}

/** Every rider's skill scores, for the teacher. */
export function teacherSkillScores(t: TeacherClass): Promise<SkillScoreRow[]> {
  return rpc<SkillScoreRow[]>('teacher_skill_scores', { p_code: t.code, p_key: t.key });
}

/** A goal as the teacher sees it. kind: 'math', 'spell', 'path' (more later; old devices skip unknown kinds). */
export interface GoalRow {
  id: string;
  kind: string;
  items: string[];
  target: number;
  due: string | null;
  badges: number[] | null;
  group_id: string | null;
  legacy: boolean;
  created_at: string;
  archived_at: string | null;
}

export interface GoalDraft {
  id: string | null;
  kind: string;
  items: string[];
  target: number;
  due: string | null;
  badges: number[] | null;
  group: string | null;
}

/** Saves a goal; resolves to its id, or null when the wing refused it. */
export function saveGoal(t: TeacherClass, g: GoalDraft): Promise<string | null> {
  return rpc<string | null>('teacher_save_goal', {
    p_code: t.code, p_key: t.key, p_id: g.id, p_kind: g.kind, p_items: g.items, p_target: g.target, p_due: g.due, p_badges: g.badges, p_group: g.group,
  });
}

export function archiveGoal(t: TeacherClass, id: string): Promise<boolean> {
  return rpc<boolean>('teacher_archive_goal', { p_code: t.code, p_key: t.key, p_id: id });
}

export function teacherGoals(t: TeacherClass): Promise<GoalRow[]> {
  return rpc<GoalRow[]>('teacher_goals', { p_code: t.code, p_key: t.key });
}

export type GroupColour = 'red' | 'blue' | 'green' | 'gold' | 'purple' | 'silver';
export interface GroupRow {
  id: string;
  colour: GroupColour;
  badges: number[];
}

export function saveGroup(t: TeacherClass, colour: GroupColour, badges: number[]): Promise<string | null> {
  return rpc<string | null>('teacher_save_group', { p_code: t.code, p_key: t.key, p_colour: colour, p_badges: badges });
}

export function teacherGroups(t: TeacherClass): Promise<GroupRow[]> {
  return rpc<GroupRow[]>('teacher_groups', { p_code: t.code, p_key: t.key });
}

/** A goal as a kid's device gets it: no group, no other badges. */
export interface KidGoal {
  id: string;
  kind: string;
  items: string[];
  target: number;
  due: string | null;
  at: string;
}

export function classGoalsFor(seat: ClassSeat): Promise<{ status: 'ok' | 'none' | 'removed'; goals?: KidGoal[] }> {
  return rpc('class_goals_for', { p_code: seat.code, p_badge: seat.badge, p_rider_key: seat.key });
}

export interface ScorePost {
  skill: string;
  score: number;
  best: number;
  answered: number;
  secs: number;
}

/** Up to 20 skill scores at once. */
export function postSkillScores(seat: ClassSeat, rows: ScorePost[]): Promise<RiderStatus> {
  return rpc<RiderStatus>('post_skill_scores2', { p_code: seat.code, p_badge: seat.badge, p_rider_key: seat.key, p_rows: rows });
}

export interface GoalScoreRow extends SkillScoreRow {
  secs: number;
}

/** Every rider's scores on these skills, for the goal board. */
export function teacherScoresFor(t: TeacherClass, skills: string[]): Promise<GoalScoreRow[]> {
  return rpc<GoalScoreRow[]>('teacher_scores_for', { p_code: t.code, p_key: t.key, p_skills: skills });
}

export interface WordPost {
  w: string;
  box: number;
  miss: number;
}

/** Up to 30 spelling-goal words at once. The wing keeps only words in this kid's spelling goals. */
export function postWordResults(seat: ClassSeat, rows: WordPost[]): Promise<RiderStatus> {
  return rpc<RiderStatus>('post_word_results', { p_code: seat.code, p_badge: seat.badge, p_rider_key: seat.key, p_rows: rows });
}

export interface WordResultRow {
  rider_id: string;
  word: string;
  box: number;
  misses: number;
  updated_at: string;
}

export function teacherWordResults(t: TeacherClass): Promise<WordResultRow[]> {
  return rpc<WordResultRow[]>('teacher_word_results', { p_code: t.code, p_key: t.key });
}

/** One sticky spot (a kind of question a kid keeps missing) for the wing. Numbers and seeds only. */
export interface SpotPost {
  skill: string;
  kind: string;
  misses: number;
  cleared: boolean;
  samples: Array<{ seed: number; lv: number; story: boolean; gv: number; given: string }>;
}

export function postSkillFlags(seat: ClassSeat, spots: SpotPost[], help: { skill: string; why: string } | null): Promise<RiderStatus> {
  return rpc<RiderStatus>('post_skill_flags', { p_code: seat.code, p_badge: seat.badge, p_rider_key: seat.key, p_spots: spots, p_help: help });
}

export interface StickyRow {
  rider_id: string;
  skill: string;
  kind: string;
  misses: number;
  samples: SpotPost['samples'];
  updated_at: string;
}

export function teacherSticky(t: TeacherClass): Promise<StickyRow[]> {
  return rpc<StickyRow[]>('teacher_sticky', { p_code: t.code, p_key: t.key });
}

export interface HelpRow {
  rider_id: string;
  skill: string;
  why: string;
  at: string;
}

export function teacherHelp(t: TeacherClass): Promise<HelpRow[]> {
  return rpc<HelpRow[]>('teacher_help', { p_code: t.code, p_key: t.key });
}

export function postCheckin(seat: ClassSeat, areas: Record<string, number>, next: string[]): Promise<RiderStatus | 'bad'> {
  return rpc<RiderStatus | 'bad'>('post_checkin', { p_code: seat.code, p_badge: seat.badge, p_rider_key: seat.key, p_areas: areas, p_next: next });
}

export interface CheckinRow {
  rider_id: string;
  num: number;
  frac: number;
  shape: number;
  alg: number;
  next: string[];
  at: string;
}

export function teacherCheckins(t: TeacherClass): Promise<CheckinRow[]> {
  return rpc<CheckinRow[]>('teacher_checkins', { p_code: t.code, p_key: t.key });
}

/** The wing's questions solved this week (one number for everyone), or null if this rider isn't in it. */
export function classWeekTotal(seat: ClassSeat): Promise<number | null> {
  return rpc<number | null>('class_week_total', { p_code: seat.code, p_badge: seat.badge, p_rider_key: seat.key });
}

/** This week's shared count and the class goal, for a rider in the wing. Null when the seat isn't known. */
export function classWeekGoal(seat: ClassSeat): Promise<WeekGoalState | null> {
  return rpc<unknown[]>('class_week_goal', { p_code: seat.code, p_badge: seat.badge, p_rider_key: seat.key }).then((rows) => cleanWeekGoal(rows?.[0]));
}

export function teacherWeekGoal(t: TeacherClass): Promise<WeekGoalState | null> {
  return rpc<unknown[]>('teacher_week_goal', { p_code: t.code, p_key: t.key }).then((rows) => cleanWeekGoal(rows?.[0]));
}

/** Sets the class goal for the week (null turns it off). Returns what the server stored. */
export function setWeekGoal(t: TeacherClass, goal: number | null): Promise<number | null> {
  return rpc<number | null>('teacher_set_week_goal', { p_code: t.code, p_key: t.key, p_goal: goal });
}
